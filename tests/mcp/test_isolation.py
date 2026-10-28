"""Processo limpo: sem cofre no grafo de imports e sockets bloqueados nas consultas."""

import subprocess
import sys
import textwrap
from contextlib import closing

from app.db import get_conn
from tests.mcp.test_server import database as synthetic_database

database = synthetic_database


def test_all_tools_without_sockets_or_keyring(database, tmp_path):
    with closing(get_conn(database)) as con:
        con.execute("UPDATE settings SET mcp_enabled=1")
        con.commit()
    code = textwrap.dedent("""
        import asyncio
        import socket
        import sys
        from pathlib import Path
        from mcp import Client
        from mcp_server.server import create_server

        assert 'keyring' not in sys.modules

        def denied(*args, **kwargs):
            raise AssertionError('O MCP não pode abrir conexão de rede.')

        async def run():
            # O asyncio do Windows usa loopback para criar o próprio loop antes das consultas.
            socket.socket.connect = denied
            socket.socket.connect_ex = denied
            socket.socket.sendto = denied
            socket.create_connection = denied
            socket.getaddrinfo = denied
            server = create_server(Path(sys.argv[1]), Path(sys.argv[2]))
            async with Client(server) as client:
                for tool in (await client.list_tools()).tools:
                    fields = tool.input_schema['properties']
                    args = {'mes': '2026-10'} if 'mes' in fields else (
                        {'inicio': '2026-10-19'} if 'inicio' in fields else {}
                    )
                    if tool.name == 'propor_tarefa':
                        args = {
                            'titulo': 'Tarefa sintética', 'data': '2026-10-28', 'duracao_min': 30
                        }
                    result = await client.call_tool(tool.name, args)
                    if tool.name in {'propor_partes_da_meta', 'propor_categoria'}:
                        assert result.is_error, tool.name
                    else:
                        assert not result.is_error, tool.name
            assert 'keyring' not in sys.modules

        asyncio.run(run())
    """)
    result = subprocess.run(
        [sys.executable, "-X", "utf8", "-c", code, str(database), str(tmp_path / "logs")],
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=45,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    assert result.stdout == ""
