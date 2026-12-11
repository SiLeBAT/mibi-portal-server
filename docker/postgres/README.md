# Local Postgres

Runs Postgres 17 for developing MiBi-Portal on Postgres instead of MongoDB.
Mongo and Postgres run side by side: the server picks one by its `databaseURI`
and stays database-agnostic, so the same build runs against either.

## Start and stop

```bash
docker compose -f docker/postgres/docker-compose.yml up -d
docker compose -f docker/postgres/docker-compose.yml down       # keeps the data
docker compose -f docker/postgres/docker-compose.yml down -v    # deletes the data
```

Postgres listens on **host port 5433** (not 5432, so a native Postgres can keep
running). Database `mibiportal`, user `mibi`, password `mibi-local-dev`.

## Run the server on it

`MIBI_DATABASE_URI` overrides `parseServer.databaseURI`, so switching needs no
edit to `config/local.json`:

```bash
MIBI_DATABASE_URI=postgres://mibi:mibi-local-dev@localhost:5433/mibiportal npm run serve
```

Without the variable the server uses the `databaseURI` from `config/local.json`
(usually Mongo).

## Getting data in

- **Empty database:** on the first start Parse creates every class from
  `src/infrastructure/parse-server/mibi-schema.json`. Users have to be made by
  hand.
- **Real data:** restore a QA dump into a local Mongo database and copy it over
  with the Mongo-to-Postgres copy script. QA data is personal data: never
  check it in.
