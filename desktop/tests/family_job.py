"""Run Windows trial processes in a Job before they can create descendants."""

import ctypes
import subprocess
import time
from ctypes import wintypes
from uuid import uuid4

if hasattr(ctypes, "WinDLL"):
    import _winapi

    kernel = ctypes.WinDLL("kernel32", use_last_error=True)

    def api(name, result, *args):
        function = getattr(kernel, name)
        function.restype = result
        function.argtypes = args
        return function

    create_job = api("CreateJobObjectW", wintypes.HANDLE, ctypes.c_void_p, wintypes.LPCWSTR)
    set_job = api(
        "SetInformationJobObject",
        wintypes.BOOL,
        wintypes.HANDLE,
        wintypes.INT,
        ctypes.c_void_p,
        wintypes.DWORD,
    )
    query_job = api(
        "QueryInformationJobObject",
        wintypes.BOOL,
        wintypes.HANDLE,
        wintypes.INT,
        ctypes.c_void_p,
        wintypes.DWORD,
        ctypes.c_void_p,
    )
    assign_job = api("AssignProcessToJobObject", wintypes.BOOL, wintypes.HANDLE, wintypes.HANDLE)
    terminate_job = api("TerminateJobObject", wintypes.BOOL, wintypes.HANDLE, wintypes.UINT)
    resume_thread = api("ResumeThread", wintypes.DWORD, wintypes.HANDLE)
    open_job = api(
        "OpenJobObjectW", wintypes.HANDLE, wintypes.DWORD, wintypes.BOOL, wintypes.LPCWSTR
    )
    open_process = api(
        "OpenProcess", wintypes.HANDLE, wintypes.DWORD, wintypes.BOOL, wintypes.DWORD
    )
    is_in_job = api(
        "IsProcessInJob",
        wintypes.BOOL,
        wintypes.HANDLE,
        wintypes.HANDLE,
        ctypes.POINTER(wintypes.BOOL),
    )


class BasicLimits(ctypes.Structure):
    _fields_ = [
        ("user_time", ctypes.c_int64 * 2),
        ("flags", wintypes.DWORD),
        ("working_set", ctypes.c_size_t * 2),
        ("process_limit", wintypes.DWORD),
        ("affinity", ctypes.c_size_t),
        ("priority_class", wintypes.DWORD),
        ("scheduling_class", wintypes.DWORD),
    ]


class ExtendedLimits(ctypes.Structure):
    _fields_ = [
        ("basic", BasicLimits),
        ("io_counters", ctypes.c_uint64 * 6),
        ("memory_limits", ctypes.c_size_t * 4),
    ]


class Accounting(ctypes.Structure):
    _fields_ = [
        ("user_times", ctypes.c_int64 * 4),
        ("page_faults", wintypes.DWORD),
        ("total_processes", wintypes.DWORD),
        ("active_processes", wintypes.DWORD),
        ("terminated_processes", wintypes.DWORD),
    ]


def require(result):
    if not result:
        raise ctypes.WinError(ctypes.get_last_error())
    return result


def is_member(process, job):
    member = wintypes.BOOL()
    require(is_in_job(process, job, ctypes.byref(member)))
    return bool(member.value)


def job_owns_pid(name, pid):
    job = require(open_job(0x0004, False, name))  # JOB_OBJECT_QUERY
    try:
        process = open_process(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
        if not process:
            return False
        try:
            return is_member(process, job)
        finally:
            _winapi.CloseHandle(process)
    finally:
        _winapi.CloseHandle(job)


class TrialJob:
    def __enter__(self):
        self.name = r"Local\TomorrowPathTrial-" + uuid4().hex
        self.handle = require(create_job(None, self.name))
        limits = ExtendedLimits()
        limits.basic.flags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        try:
            require(set_job(self.handle, 9, ctypes.byref(limits), ctypes.sizeof(limits)))
        except BaseException:
            _winapi.CloseHandle(self.handle)
            raise
        return self

    def __exit__(self, *_):
        try:
            if self.active_count():
                self.stop()
        finally:
            _winapi.CloseHandle(self.handle)

    def stop(self):
        processes = []
        try:
            for pid in self.process_ids():
                process = open_process(
                    0x00101000, False, pid
                )  # SYNCHRONIZE | QUERY_LIMITED_INFORMATION
                if process:
                    processes.append(process)
                    if not is_member(process, self.handle):
                        _winapi.CloseHandle(processes.pop())
            require(terminate_job(self.handle, 1))
            deadline = time.monotonic() + 10
            # The active count can drop before a terminated process releases its files.
            for process in processes:
                remaining = max(0, int((deadline - time.monotonic()) * 1000))
                if _winapi.WaitForSingleObject(process, remaining) != _winapi.WAIT_OBJECT_0:
                    raise RuntimeError("A trial process did not stop after Job termination.")
            if not self.wait_empty(max(0, deadline - time.monotonic())):
                raise RuntimeError("The trial Job did not stop after termination.")
        finally:
            for process in processes:
                _winapi.CloseHandle(process)

    def process_ids(self):
        capacity = 8
        while True:

            class ProcessList(ctypes.Structure):
                _fields_ = [
                    ("assigned", wintypes.DWORD),
                    ("length", wintypes.DWORD),
                    ("pids", ctypes.c_size_t * capacity),
                ]

            result = ProcessList()
            if query_job(self.handle, 3, ctypes.byref(result), ctypes.sizeof(result), None):
                return result.pids[: result.length]
            if ctypes.get_last_error() != 234:  # ERROR_MORE_DATA
                require(False)
            capacity = max(capacity * 2, result.assigned)

    def active_count(self):
        accounting = Accounting()
        require(
            query_job(self.handle, 1, ctypes.byref(accounting), ctypes.sizeof(accounting), None)
        )
        return accounting.active_processes

    def wait_empty(self, seconds):
        deadline = time.monotonic() + seconds
        while self.active_count():
            if time.monotonic() >= deadline:
                return False
            time.sleep(0.05)
        return True

    def run(self, command, *, cwd, env, timeout):
        # _winapi retains the primary thread handle, so we can assign the suspended process.
        proc, thread, pid, _ = _winapi.CreateProcess(
            command[0],
            subprocess.list2cmdline(command),
            None,
            None,
            False,
            0x00000004,
            {**env, "TP_FAMILY_JOB": self.name},
            str(cwd),
            subprocess.STARTUPINFO(),
        )
        try:
            try:
                require(assign_job(self.handle, proc))
            except BaseException:
                # This suspended process never joined the Job and must be closed directly.
                _winapi.TerminateProcess(proc, 1)
                _winapi.WaitForSingleObject(proc, 10_000)
                raise
            if resume_thread(thread) == 0xFFFFFFFF:
                raise ctypes.WinError(ctypes.get_last_error())
            deadline = time.monotonic() + timeout
            while _winapi.WaitForSingleObject(proc, 100) != _winapi.WAIT_OBJECT_0:
                if time.monotonic() >= deadline:
                    raise subprocess.TimeoutExpired(command, timeout)
            if not self.wait_empty(3):
                raise RuntimeError(f"Trial controller PID {pid} exited with live descendants.")
            if status := _winapi.GetExitCodeProcess(proc):
                raise subprocess.CalledProcessError(status, command)
            return pid
        finally:
            _winapi.CloseHandle(thread)
            _winapi.CloseHandle(proc)
