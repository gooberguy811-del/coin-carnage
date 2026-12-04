#!/usr/bin/env python3
"""Post CHANGELOG.md entries to a Discord webhook.

    DISCORD_WEBHOOK=<url> python3 .github/scripts/post-changelog.py          # newest entry
    DISCORD_WEBHOOK=<url> python3 .github/scripts/post-changelog.py --all    # every entry, oldest first
    python3 .github/scripts/post-changelog.py --dry-run                      # print what would be sent

The webhook URL is a secret: keep it in the DISCORD_WEBHOOK repository secret, never in the repo.
"""
import json, os, re, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
COLOR = 0xFF3FA4  # the arcade's neon pink


def entries(text):
    """[(title, body)] newest first, one per '## ' heading."""
    out, cur = [], None
    for line in text.splitlines():
        if line.startswith('## '):
            cur = [line[3:].strip(), []]
            out.append(cur)
        elif cur is not None:
            cur[1].append(line)
    return [(t, '\n'.join(b).strip()) for t, b in out]


def chunks(body, limit=3900):
    """Split on blank lines so no embed goes over Discord's description limit."""
    parts, cur = [], ''
    for para in re.split(r'\n\s*\n', body):
        if cur and len(cur) + len(para) + 2 > limit:
            parts.append(cur)
            cur = para
        else:
            cur = (cur + '\n\n' + para) if cur else para
    if cur:
        parts.append(cur)
    return parts


def message(title, body, play):
    descs = chunks(body)
    if play:
        descs[-1] += f'\n\n[Play Coin-Op Carnage]({play})'
    embeds = []
    for i, d in enumerate(descs):
        e = {'description': d, 'color': COLOR}
        if i == 0:
            e['title'] = title
        embeds.append(e)
    embeds[-1]['footer'] = {'text': 'Coin-Op Carnage changelog'}
    return {'username': 'Coin-Op Carnage', 'embeds': embeds, 'allowed_mentions': {'parse': []}}


def send(url, payload):
    req = urllib.request.Request(url, data=json.dumps(payload).encode(), method='POST',
                                 headers={'Content-Type': 'application/json', 'User-Agent': 'coin-carnage-changelog/1.0'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=20):
                return
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 3:  # rate limited: wait as told, then retry
                time.sleep(float(json.loads(e.read() or b'{}').get('retry_after', 2)) + 0.5)
                continue
            raise SystemExit(f'Discord refused the post: HTTP {e.code} {e.read()[:300]!r}')


def main():
    args = set(sys.argv[1:])
    with open(os.path.join(ROOT, 'CHANGELOG.md'), encoding='utf-8') as f:
        found = entries(f.read())
    if not found:
        raise SystemExit('CHANGELOG.md has no "## " entries.')
    picked = list(reversed(found)) if '--all' in args else found[:1]
    repo = os.environ.get('GITHUB_REPOSITORY', '')
    play = os.environ.get('PLAY_URL') or (f'https://{repo.split("/")[0]}.github.io/{repo.split("/")[1]}/' if '/' in repo else '')
    payloads = [message(t, b, play) for t, b in picked]
    if '--dry-run' in args:
        print(json.dumps(payloads, indent=2, ensure_ascii=False))
        return
    url = os.environ.get('DISCORD_WEBHOOK', '').strip()
    if not url:
        print('DISCORD_WEBHOOK is not set, so nothing was posted.')
        return
    for p in payloads:
        send(url, p)
        time.sleep(1)
    print(f'Posted {len(payloads)} changelog entr{"y" if len(payloads) == 1 else "ies"} to Discord.')


if __name__ == '__main__':
    main()
