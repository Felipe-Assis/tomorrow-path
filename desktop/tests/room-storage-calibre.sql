-- Synthetic Calibre catalog from reading-room/tests/conftest.py.
CREATE TABLE books(id INTEGER PRIMARY KEY, title TEXT, sort TEXT, timestamp TEXT,
  pubdate TEXT, series_index REAL, author_sort TEXT, isbn TEXT, path TEXT,
  has_cover BOOL, last_modified TEXT, uuid TEXT);
CREATE TABLE authors(id INTEGER PRIMARY KEY, name TEXT, sort TEXT);
CREATE TABLE books_authors_link(id INTEGER PRIMARY KEY, book INT, author INT);
CREATE TABLE tags(id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE books_tags_link(id INTEGER PRIMARY KEY, book INT, tag INT);
CREATE TABLE series(id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE books_series_link(id INTEGER PRIMARY KEY, book INT, series INT);
CREATE TABLE identifiers(id INTEGER PRIMARY KEY, book INT, type TEXT, val TEXT);
CREATE TABLE comments(id INTEGER PRIMARY KEY, book INT, text TEXT);
CREATE TABLE languages(id INTEGER PRIMARY KEY, lang_code TEXT);
CREATE TABLE books_languages_link(id INTEGER PRIMARY KEY, book INT, lang_code INT);
CREATE TABLE data(id INTEGER PRIMARY KEY, book INT, format TEXT, uncompressed_size INT, name TEXT);
CREATE TABLE last_read_positions(id INTEGER PRIMARY KEY, book INT, format TEXT, user TEXT,
  device TEXT, cfi TEXT, epoch REAL, pos_frac REAL);
INSERT INTO books VALUES(1,'Range','Range, David',' 2026-01-01','2019-01-01',0,'Epstein, David',
  '9780735214484','David Epstein/Range (1)',1,'2026-01-01','u1');
INSERT INTO authors VALUES(1,'David Epstein','Epstein, David');
INSERT INTO books_authors_link VALUES(1,1,1);
INSERT INTO tags VALUES(1,'Business & Finance');
INSERT INTO books_tags_link VALUES(1,1,1);
INSERT INTO identifiers VALUES(1,1,'isbn','9780735214484');
INSERT INTO comments VALUES(1,1,'Why generalists triumph.');
INSERT INTO data VALUES(1,1,'AZW3',1000,'Range - David Epstein');
INSERT INTO languages VALUES(1,'eng');
INSERT INTO books_languages_link VALUES(1,1,1);
INSERT INTO last_read_positions VALUES(1,1,'AZW3','u1','dev','/1',1.0,0.42);
