# VPS Onboarding — schlemmbot

One-time manual steps to bring schlemmbot onto the VPS. The owner executes these; an agent does not
SSH to prod. Mirrors the `planetary-health-diet` onboarding.

## 1. DNS

Create an A record `${APP_DOMAIN}` (e.g. `schlemmbot.example.com`) pointing to the VPS IP.
Wait for propagation before step 6.

## 2. Clone

```bash
cd /opt/apps
sudo -u github-actions git clone <repo-url> schlemmbot
```

## 3. Ship secrets

From local:

```bash
scp -P <PORT> .envs/.compose.prod .envs/.app.prod .envs/.postgres.prod infra@<VPS>:/tmp/
```

On VPS:

```bash
cd /opt/apps/schlemmbot
sudo mv /tmp/.compose.prod /tmp/.app.prod /tmp/.postgres.prod .envs/
sudo chown root:root .envs/.compose.prod .envs/.app.prod .envs/.postgres.prod
sudo chmod 600 .envs/.compose.prod .envs/.app.prod .envs/.postgres.prod
sudo chmod +t .envs   # sticky bit — prevents github-actions from deleting root-owned .prod files
```

**Do not** `chown -R root:root .envs/` — that breaks `git pull` updates of `.dev`/`.example` files
since git needs write on the parent dir to atomically replace tracked files.

## 4. Deploy scripts

```bash
sudo cp scripts/pre-deploy.sh scripts/deploy.sh scripts/post-deploy.sh /opt/deployment-scripts/schlemmbot/
sudo chown root:root /opt/deployment-scripts/schlemmbot/*.sh
sudo chmod 755 /opt/deployment-scripts/schlemmbot/*.sh
```

Add the sudoers entry for `github-actions` to run `deploy.sh` and `post-deploy.sh` as root:

```
github-actions ALL=(root) NOPASSWD: /opt/deployment-scripts/schlemmbot/deploy.sh *, /opt/deployment-scripts/schlemmbot/post-deploy.sh *
```

## 5. GitHub secrets

Set these in the repo's Settings → Secrets → Actions:

| Secret | Value |
|--------|-------|
| `VPS_HOST` | VPS IP address or hostname |
| `VPS_PORT` | SSH port (e.g. `2222`) |
| `VPS_USER` | `github-actions` |
| `VPS_SSH_KEY` | Private SSH key for the `github-actions` user |
| `VPS_HOST_KEY` | Pinned host key entry (capture below) |

Capture the host key from two sources and compare:

```bash
# From local
ssh-keyscan -p <PORT> -t ed25519 <VPS_IP>

# On the VPS itself
cat /etc/ssh/ssh_host_ed25519_key.pub
```

The values must match. Use the `ssh-keyscan` output as `VPS_HOST_KEY`.

## 6. First deploy

```bash
git tag v0.1.0
git push origin v0.1.0
```

Watch the Action run. Confirm:
- `pre-deploy.sh` checks out the tag and validates files
- `deploy.sh` builds and starts containers, health checks pass. The `migrate` and `seed`
  one-shots run before `app` and end as `Exited (0)` — that is expected, not a crash.
- `post-deploy.sh` verifies `/healthz` returns 200, prunes images, reports status

Verify end-to-end:

```bash
curl -I https://${APP_DOMAIN}           # Traefik route live
curl https://${APP_DOMAIN}/healthz      # App responding
```

Log in at `https://${APP_DOMAIN}` with the demo account (or register a new one).

## 7. Rollback

Redeploy a prior tag:

```bash
git tag v0.1.1-rollback v0.1.0
git push origin v0.1.1-rollback
```

DB migrations are **forward-only**. For destructive schema changes:
1. Back up the database before deploy (`docker compose exec db pg_dump ...`)
2. Use keep/backfill/drop patterns across two migrations
3. If a migration fails, restore from backup
