// npx tsx server/consulta.test.ts (não acessa o banco)
import assert from 'node:assert/strict';
import { bandaMae, evaluateFormula, formatNumber, limparLayout, type Band, type ReportParameter } from '../lib/relatorio.js';

process.env.MYSQL_HOST ||= 'x';
process.env.MYSQL_USER ||= 'x';
process.env.MYSQL_PASSWORD ||= 'x';
process.env.SESSION_SECRET ||= 'x'.repeat(32);
const { montarSql, outroBanco, validarSql } = await import('./consulta.js');

const params: ReportParameter[] = [
  { id: 'nome', display: '', type: 'Pesquisa' },
  { id: 'valor', display: '', type: 'NumeroDecimal' },
  { id: 'qtd', display: '', type: 'NumeroInteiro', defaultValue: '7' },
];
const sql = (s: string, v = {}, mae?: any) => montarSql(s, params, v, 3, mae);

assert.equal(sql('a = [par.valor] AND b = par.qtd AND e = :empresa', { valor: '1.467,45' }), 'a = 1467.45 AND b = 7 AND e = 3');
assert.equal(sql('a = [PAR.NOME]', { nome: "x' OR 1=1 -- " }), "a = 'x\\' OR 1=1 -- '");
assert.equal(sql("a LIKE '%[par.nome]%'", { nome: "x' OR '1" }), "a LIKE '%x\\' OR \\'1%'");
// Valor com cara de marcador não é relido
assert.equal(sql('a = [par.nome] AND b = [par.qtd]', { nome: '[par.qtd] :empresa' }), "a = '[par.qtd] :empresa' AND b = 7");
assert.equal(sql('a = [par.qtd]', { qtd: '1 OR 1=1' }), 'a = 111');
assert.equal(sql("-- [par.x]\na = ':empresa'"), "-- [par.x]\na = ':empresa'");
assert.throws(() => sql("a = '[par.nome]", { nome: ' OR 1=1 -- ' }), /sem fechar/);
assert.throws(() => sql('a = [par.outro]'), /não está cadastrado/);

const mae = { banda: { id: 'b1', name: 'Pedidos', aliasName: 'ped' } as Band, linha: { id: 9, 'ped.id': 9, obs: "d'água", 'cli.id': 4, nulo: null } };
assert.equal(sql('p = [ped.ID] AND c = [cli.id] AND o = [ped.obs] AND n = [ped.nulo]', {}, mae), "p = 9 AND c = 4 AND o = 'd\\'água' AND n = NULL");
const filha = { id: 'b2', name: 'Itens', sqlQuery: 'select * from i where p = [par.qtd] and x = [ped.id]' } as Band;
assert.equal(bandaMae(filha, [mae.banda, filha])?.id, 'b1');
assert.equal(bandaMae(mae.banda, [mae.banda, filha]), null);

assert.equal(validarSql(" select ';' ; "), "select ';'");
assert.ok(validarSql('-- vendas\nwith a as (select 1) select * from a'));
for (const ruim of ['delete from x', 'select 1; drop table x', 'select senha_hash from u', "select 1 into outfile 'x'", 'select /*! 1 */ 1', 'select sleep(9)', "select 'a"])
  assert.throws(() => validarSql(ruim), Error, ruim);

// Só o banco do usuário
const bancos = ['bmerp_000000', 'bmerp_999999', 'bmsoft', 'cliente-x', 'mysql'];
const outro = (s: string) => outroBanco(s, bancos, 'bmerp_999999');
for (const ruim of ['select * from bmerp_000000.x', 'select * from `BMERP_000000` . `x`', 'select 1 from a,bmsoft/**/.versoes', 'select * from `cliente-x`.t', 'select * from mysql.user']) assert.ok(outro(ruim), ruim);
for (const bom of ['select p.id from pedidos p', 'select * from bmerp_999999.x', "select 'bmsoft.x' -- mysql.user"]) assert.equal(outro(bom), undefined, bom);

for (const [v, f, r] of [[50, '###.##0', '50'], ['1234', '###.##0', '1.234'], ['1234.5', '###.##0,00', '1.234,50'], ['0.5', '0.000', '0,500'], ['1.234 un', '###.##0', '1.234 un']] as const) assert.equal(formatNumber(v, f), r);

// Decimal do banco não perde a vírgula; parâmetro digitado usa ponto de milhar
assert.equal(evaluateFormula('[[qtd]*2]', { qtd: '0.500' }), 1);
assert.equal(evaluateFormula('[[par.total]*2]', {}, { total: '1.234' }), 2468);
assert.deepEqual(limparLayout({ mysqlPassword: 'x', bands: [{ id: 'b', sqlRows: [1] }] } as any), { bands: [{ id: 'b' }] });
console.log('ok');
