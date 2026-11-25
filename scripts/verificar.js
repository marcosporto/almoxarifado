#!/usr/bin/env node
/* Verificações rápidas que rodam no CI e localmente:  npm run check
 *
 * 1. SINTAXE — compila (sem executar) todo JavaScript do projeto: os js/, o sw.js, o
 *    apps-script.gs e os <script> embutidos no index.html. Um caractere solto já derrubou o
 *    app inteiro uma vez (v27, "alerx'tDialog"); isto pega antes de publicar.
 * 2. FORMATAÇÃO — as regras do .editorconfig: sem espaço no fim da linha, sem tab, arquivo
 *    terminando com quebra de linha. Não reformata nada: só aponta.
 *
 * Sem dependências (o projeto não usa node_modules — ver .specs/codebase/TESTING.md).
 * Sai com código 1 se algo falhar, o que reprova o CI.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execSync } = require('node:child_process');

const raiz = path.join(__dirname, '..');
const erros = [];
const rel = f => path.relative(raiz, f).split(path.sep).join('/');

function compilar(codigo, arquivo, linhaInicial = 0) {
  try {
    new vm.Script(codigo, { filename: arquivo, lineOffset: linhaInicial });
  } catch (e) {
    const onde = (e.stack || '').split('\n')[0];
    erros.push(`[sintaxe] ${onde} — ${e.message}`);
  }
}

// --- 1. Sintaxe -------------------------------------------------------------
const arquivosJs = ['sw.js', 'apps-script.gs']
  .concat(fs.readdirSync(path.join(raiz, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f));
for (const f of arquivosJs) compilar(fs.readFileSync(path.join(raiz, f), 'utf8'), f);

// <script> SEM src= dentro do index.html, com o número de linha real para o erro apontar certo.
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const reScript = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
let m, blocos = 0;
while ((m = reScript.exec(html))) {
  const linha = html.slice(0, m.index + m[0].indexOf('>') + 1).split('\n').length - 1;
  compilar(m[1], 'index.html', linha);
  blocos++;
}
if (!blocos) erros.push('[sintaxe] index.html: nenhum <script> embutido encontrado (o verificador está desatualizado?)');

// --- 2. Formatação ------------------------------------------------------------
const TEXTO = /\.(js|gs|html|css|json|md|yml|yaml|svg|toml|txt)$|^\.(editorconfig|gitignore|gitattributes)$/;
let versionados;
try {
  versionados = execSync('git ls-files', { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    .split('\n').filter(Boolean);
} catch {
  versionados = [];   // fora de um repositório git: pula a formatação
}
for (const f of versionados) {
  if (!TEXTO.test(path.basename(f))) continue;
  const abs = path.join(raiz, f);
  if (!fs.existsSync(abs)) continue;
  const conteudo = fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n'); // CRLF do Windows é ok localmente
  const linhas = conteudo.split('\n');
  linhas.forEach((l, i) => {
    if (/[ \t]+$/.test(l)) erros.push(`[formato] ${f}:${i + 1} espaço no fim da linha`);
    if (/\t/.test(l)) erros.push(`[formato] ${f}:${i + 1} tab (use espaços)`);
  });
  if (conteudo.length && !conteudo.endsWith('\n')) erros.push(`[formato] ${f}: falta quebra de linha no fim do arquivo`);
}

// --- Resultado ---------------------------------------------------------------
if (erros.length) {
  console.error(erros.join('\n'));
  console.error(`\n✖ ${erros.length} problema(s).`);
  process.exit(1);
}
console.log(`✔ sintaxe: ${arquivosJs.length} arquivos + ${blocos} <script> do index.html · formato: ${versionados.length} arquivos versionados`);
