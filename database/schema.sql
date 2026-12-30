CREATE DATABASE IF NOT EXISTS trvp_013
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE trvp_013;

CREATE TABLE IF NOT EXISTS stop_catalog (
  code        VARCHAR(16)  PRIMARY KEY,
  name        VARCHAR(120) NOT NULL UNIQUE,
  pos_x       INT          NOT NULL DEFAULT 0,
  pos_y       INT          NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS stop_connections (
  from_stop_code VARCHAR(16) NOT NULL,
  to_stop_code   VARCHAR(16) NOT NULL,
  PRIMARY KEY (from_stop_code, to_stop_code),
  CONSTRAINT fk_conn_from FOREIGN KEY (from_stop_code) REFERENCES stop_catalog(code) ON DELETE CASCADE,
  CONSTRAINT fk_conn_to   FOREIGN KEY (to_stop_code)   REFERENCES stop_catalog(code) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS routes (
  id         VARCHAR(64) PRIMARY KEY,
  number     INT         NOT NULL UNIQUE,
  created_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS route_stops (
  id         VARCHAR(64) PRIMARY KEY,
  route_id   VARCHAR(64) NOT NULL,
  stop_code  VARCHAR(16) NOT NULL,
  position   INT         NOT NULL,
  CONSTRAINT fk_rs_route FOREIGN KEY (route_id)  REFERENCES routes(id)         ON DELETE CASCADE,
  CONSTRAINT fk_rs_stop  FOREIGN KEY (stop_code) REFERENCES stop_catalog(code) ON DELETE RESTRICT,
  INDEX idx_rs_route_pos (route_id, position)
) ENGINE=InnoDB;
