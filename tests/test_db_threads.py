import threading

from app.db import get_conn


def test_connection_can_be_used_in_another_thread(tmp_path):
    # FastAPI abre a dependência numa thread do pool e roda a rota síncrona em outra.
    con = get_conn(tmp_path / "t.db")
    erros: list[BaseException] = []

    def usar() -> None:
        try:
            con.execute("SELECT 1").fetchone()
        except BaseException as exc:  # noqa: BLE001
            erros.append(exc)

    t = threading.Thread(target=usar)
    t.start()
    t.join()
    con.close()
    assert erros == []
