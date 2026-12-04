# Flows CLI gotchas

`postman flows <subcommand> -h` is the source for flags. These are the things
its output doesn't say, or says in a way that misleads.

- **Short flags change meaning between subcommands.** `-f` is `--filter` on
  `list`, `--input-file` on `trigger` and `run`, and `--flow` on `list-runs`;
  `-r` is `--result` on `trigger`, `--range` on `list-runs` and `--run-id` on
  `get-run`; `-t` is `--timeout` on `deploy` and `--trigger` on `update`. Use
  long flags when carrying a command from one subcommand to another.
- **`deploy` needs `-p, --path`** even though `-h` doesn't mark it required.
  Its `--timeout` takes units (`5000ms`, from 5000ms to 60000ms), not a bare
  number.
- **`--auth` differs:** a bare switch on `deploy`, `on|off` on `update`.
  `update` needs at least one of `--trigger` or `--auth`. Both change the live
  trigger for every caller, and `--auth off` removes authentication; it isn't a
  fix for a failed login.
- **`flows run`** runs a local file, needs `postman login`, and is documented
  for Enterprise plans. A flow with connector blocks needs `--workspace` even
  locally. `-x` defeats a CI gate (**ci-integration**).
- **Dataset iteration** (`--iteration-data-dataset` with
  `--iteration-data-view`, marked beta in `-h`) runs once per row;
  `-m input=column` maps only inputs whose names don't already match a column.
  **datasets** builds the view.
- **`list-runs` looks back one hour by default** (`-r 3d` widens it); widen it
  before deciding a run is missing.
- **`get-run --filter`** matches a block ID prefix, and run IDs come in several
  shapes: pass the one `trigger` or `list-runs` printed, verbatim.
