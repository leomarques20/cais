#!/usr/bin/env python3
"""Atualiza a lista SHELL e a versão do sw.js com os arquivos que existem no projeto. uso: python3 tools/gerar_sw.py 1.2.0"""
import glob, os, re, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
arqs = ['./', 'index.html', 'manifest.webmanifest']
arqs += sorted(glob.glob('css/*.css')) + sorted(glob.glob('js/**/*.js', recursive=True))
arqs += ['vendor/xterm.js', 'vendor/xterm.css', 'vendor/addon-fit.js', 'vendor/office/jszip.min.js']
arqs += sorted(glob.glob('vendor/fontes/*-latin-*.woff2')) + ['icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png']
arqs = [a for a in arqs if a == './' or os.path.exists(a)]
s = open('sw.js').read()
s = re.sub(r"const VERSION = '[^']*'", f"const VERSION = 'cais-v{sys.argv[1]}'", s)
lista = ''.join(f"  {a!r},\n" for a in arqs)
s = re.sub(r"const SHELL = \[.*?\];", lambda m: f"const SHELL = [\n{lista}];", s, flags=re.S)
open('sw.js', 'w').write(s); print(len(arqs), 'arquivos, versão', sys.argv[1])
