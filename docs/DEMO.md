# Six-minute demo

## Before you start

```bash
docker compose up -d --build
docker compose ps        # wait until infratrack-app is healthy
```

Start it at least two minutes early so `web-server-01` already has a real reading. For a clean start, `docker compose down -v` deletes the demo database first.

| User | Password | Can |
|------|----------|-----|
| `admin` | `admin123` | read and write |
| `viewer` | `viewer123` | read only |

## Script

**1. Log in as `admin`** at <http://localhost:3000> (30 s). Four assets appear: one active, two in maintenance and one inactive.

**2. Real monitoring** (1 min). `web-server-01` is an SSH container in the same stack. The strip on its card has one mark per minute: a short amber mark is a minute without a reading. Click the card to open its charts, and move the pointer over one to read the same minute in all three. The other assets contain sample readings and are paused: only active assets are contacted.

**3. A host that does not answer** (1 min). Add an asset: name `backup-server-01`, address `192.0.2.20`, any user and password. The summary counts it under **Needs attention**, and its card goes first with `—` and a warning, not a healthy 0%. "Active" is what the user configured; the warning says what the host does.

**4. Activity** (1 min). Open **Activity** in the top bar: who changed what, and the interruptions that monitoring found. Create one:

```bash
docker stop infratrack-ssh-target-1     # up to a minute later: "Stopped reporting"
docker start infratrack-ssh-target-1    # on the next reading: "Reporting again", with the time
```

The interruption is announced once, however long it lasts. Each asset has its own history in the **Activity** tab of its panel.

**5. Validation** (30 s). In the same form, try `999.999.999.999`: the form explains the problem. The API applies the same rule.

**6. Roles** (1 min). Log out and enter as `viewer`: the edit and add buttons and the Settings tab are gone. Hiding buttons is not security, so check that the API refuses too:

```bash
TOKEN=$(curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"viewer","password":"viewer123"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')

curl -i -X DELETE http://localhost:8080/api/v1/assets/11111111-1111-1111-1111-111111111111 \
  -H "Authorization: Bearer $TOKEN"        # 403
```

**7. Encryption at rest** (30 s). The stored password is not readable:

```bash
docker exec infratrack-postgres psql -U infratrack_user -d infratrack \
  -c "SELECT name, username, password FROM assets;"
```

**8. Observability** (30 s).

```bash
curl -s http://localhost:8080/actuator/health
curl -s http://localhost:8080/actuator/prometheus | grep infratrack_
```

Swagger UI is at <http://localhost:8080/swagger-ui.html>.

## If something fails

| Symptom | Action |
|---------|--------|
| The asset list gives an error after changing the encryption key | Restore the previous key, or `docker compose down -v` to start over |
| A port is in use (3000, 8080, 5433, 2222) | `docker compose ps -a` and stop what is using it |
| A container name already exists | `docker compose down`, then start again |
| The dashboard says the server is not answering after restarting only the app | `docker compose restart frontend`: nginx keeps the address the app had when it started |
| `web-server-01` has no new readings | `docker compose logs app \| grep "collection failed"` |
