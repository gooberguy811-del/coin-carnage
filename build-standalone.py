"""Builds index.html (the GitHub Pages front page): the arcade, its four games and the PeerJS room layer in one file
that runs in any browser, with online parties and lobbies that work without claude.ai."""
import json, pathlib
HERE = pathlib.Path(__file__).resolve().parent
GAMES = ['slither-slaughter', 'tetromino-mayhem', 'puck-panic', 'rack-attack']
arcade = (HERE / 'arcade.html').read_text(encoding='utf-8')
net = (HERE / 'standalone-net.js').read_text(encoding='utf-8')
title_end = arcade.index('</title>') + len('</title>')
head = ('<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        + arcade[:title_end] +
        '<style>:root{box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}'
        'body{margin:0}[hidden]{display:none!important}</style></head><body>\n')
pre = '<script>window.__COC_STANDALONE=true;</script>\n<script>\n' + net.replace('</script', '<\\/script') + '\n</script>\n'
embeds = ''
for g in GAMES:
    html = (HERE / 'games' / f'{g}.html').read_text(encoding='utf-8')
    embeds += f'<script type="application/json" id="game-src-{g}">' + json.dumps(html).replace('<', '\\u003c') + '</script>\n'
out = head + pre + arcade[title_end:] + '\n' + embeds + '</body></html>\n'
(HERE / 'index.html').write_text(out, encoding='utf-8')
print(f'wrote index.html ({len(out.encode()):,} bytes)')
