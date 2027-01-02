# Table backup (issue #19)

- Master menu: "Baixar backup" saves one JSON file (saved table plus uploaded audio); "Restaurar backup" writes it back under its original code and the master joins it again.
- The file holds every secret of the table. Commands are host only; the file is built and received in 1 MB pieces.
- Restoring over an existing table requires being its master; the previous file is kept as `<code>.json.bak`. An open table other than the current one is refused.
- Restoring from a new browser gives that browser the master's seat. Players whose browser lost its token (new address, cleared data) join as new members and do not get their old character back.
