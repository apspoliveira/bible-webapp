#!/usr/bin/env python3
"""Gera index.html com pares antes/depois (png em docs/antes-depois)."""
import glob,os,json,collections
os.chdir(os.path.dirname(os.path.abspath(__file__)))  # sempre na pasta da galeria, nunca onde for corrido
notes=json.load(open('notas.json')) if os.path.exists('notas.json') else {}
slugs=collections.OrderedDict()
for f in sorted(glob.glob('*-antes.png')+glob.glob('*-depois.png')):
    b=f[:-4]; side=b.rsplit('-',1)[1]; rest=b.rsplit('-',1)[0]; dev=rest.rsplit('-',1)[1]; slug=rest.rsplit('-',1)[0]
    slugs.setdefault(slug,{}).setdefault(dev,{})[side]=f
h=['<!doctype html><meta charset=utf-8><title>Antes e depois</title><style>body{font:16px/1.5 system-ui;margin:2rem;max-width:90rem;color:#1b2540}h2{margin-top:3rem}.row{display:flex;gap:1.5rem;align-items:flex-start;margin:1rem 0 2rem;flex-wrap:wrap}figure{margin:0}figcaption{font-weight:600;margin-bottom:.4rem}img{border:1px solid #ccd;max-width:100%;height:auto}.m img{width:300px}.d img{width:620px}.sem{padding:2rem;border:1px dashed #aab;border-radius:.5rem;color:#667}</style><h1>Antes e depois</h1><p>«Antes» = versão do último commit (HEAD). «Depois» = versão atual.</p>']
for s,devs in slugs.items():
    h.append(f'<h2>{s}</h2>')
    if s in notes: h.append(f'<p>{notes[s]}</p>')
    for dev in ('mobile','desktop'):
        if dev not in devs: continue
        d=devs[dev]; cls='m' if dev=='mobile' else 'd'
        h.append(f'<h3>{dev}</h3><div class="row {cls}">')
        for side in ('antes','depois'):
            if side in d: h.append(f'<figure><figcaption>{side.capitalize()}</figcaption><a href="{d[side]}"><img src="{d[side]}"></a></figure>')
            else: h.append(f'<figure><figcaption>{side.capitalize()}</figcaption><div class="sem">página nova, não existia</div></figure>')
        h.append('</div>')
open('index.html','w').write('\n'.join(h))
