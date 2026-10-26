import socket

import pytest


def test_external_network_is_blocked_before_connect():
    with socket.socket() as connection, pytest.raises(AssertionError, match="loopback"):
        connection.connect(("192.0.2.1", 443))


def test_external_dns_is_blocked_before_resolution():
    with pytest.raises(AssertionError, match="loopback"):
        socket.getaddrinfo("example.com", 443)
