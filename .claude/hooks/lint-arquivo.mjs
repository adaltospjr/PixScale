import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const SERVICOS = ['pixscale-gateway', 'pixscale-worker', 'api-registration-limits', 'pixscale-web'];

let entrada = '';
for await (const parte of process.stdin) entrada += parte;

const arquivo = JSON.parse(entrada || '{}').tool_input?.file_path;
if (!arquivo || !/\.(ts|tsx)$/.test(arquivo)) process.exit(0);

const raiz = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const caminho = path.resolve(raiz, arquivo);
const relativo = path.relative(raiz, caminho);
const servico = SERVICOS.find((nome) => relativo.startsWith(nome + path.sep));
if (!servico) process.exit(0);

const pastaServico = path.join(raiz, servico);
if (!existsSync(path.join(pastaServico, 'node_modules'))) process.exit(0);

try {
  execFileSync('npx', ['eslint', path.relative(pastaServico, caminho)], {
    cwd: pastaServico,
    stdio: 'pipe',
  });
} catch (erro) {
  const saida = `${erro.stdout?.toString() ?? ''}${erro.stderr?.toString() ?? ''}`;
  process.stderr.write(`ESLint encontrou problemas em ${relativo}:\n${saida}`);
  process.exit(2);
}