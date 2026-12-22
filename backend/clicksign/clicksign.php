<?php
/**
 * RQ — Assinatura de contratos pelo Clicksign (API v3, envelopes).
 * Roda na hospedagem PHP (api.rqcontabilidade.com.br/clicksign/clicksign.php).
 *   - só a equipe da RQ (admin ou gestor) usa;
 *   - o texto do contrato é lido do banco pelo próprio serviço (o navegador não manda o conteúdo);
 *   - a chave de acesso do Clicksign fica SÓ em config.local.php, nesta pasta, fora do repositório.
 *
 * config.local.php (criar na hospedagem; nunca no GitHub):
 * <?php return [
 *   'clicksign' => [
 *     'token'      => 'CHAVE_DE_ACESSO_DO_CLICKSIGN',
 *     'ambiente'   => 'sandbox',            // 'sandbox' para testes, 'producao' depois
 *     'signatarios_rq' => [['nome' => 'Ricardo Queiroz', 'email' => 'email@do.ricardo']],
 *   ],
 * ];
 */
declare(strict_types=1);
@ini_set('display_errors', '0');
header('X-Content-Type-Options: nosniff'); header('X-Frame-Options: DENY'); header('Referrer-Policy: no-referrer'); header('Cache-Control: no-store');
date_default_timezone_set('America/Manaus');

$CFG = [
  'supabase_url' => 'https://ciylpjtxhvdmvapeatcd.supabase.co',
  'supabase_key' => 'sb_publishable_D43CEVQ6XVIQIs3sYfY6Mw_MoQOMNGp',
  'origens'      => ['https://rqcontabilidade.com.br', 'https://www.rqcontabilidade.com.br'],
  'clicksign'    => ['token' => '', 'ambiente' => 'sandbox', 'signatarios_rq' => []],
  'hosts'        => ['sandbox' => 'https://sandbox.clicksign.com/api/v3', 'producao' => 'https://app.clicksign.com/api/v3'],
];
$CFG_ERRO = null;
if (is_file(__DIR__ . '/config.local.php')) {
  try { $CFG = array_replace_recursive($CFG, (array) require __DIR__ . '/config.local.php'); }
  catch (\Throwable $e) { $CFG_ERRO = 'Erro no config.local.php, linha ' . $e->getLine() . ' (' . get_class($e) . ')'; }
}

function resp(int $code, array $body): void { http_response_code($code); header('Content-Type: application/json; charset=utf-8'); echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
function falha(int $code, string $msg): void { resp($code, ['ok' => false, 'erro' => $msg]); }
function http(string $metodo, string $url, array $headers = [], ?string $corpo = null): array {
  $ch = curl_init($url);
  $o = [CURLOPT_CUSTOMREQUEST => $metodo, CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $headers, CURLOPT_TIMEOUT => 60, CURLOPT_CONNECTTIMEOUT => 15, CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2];
  if ($corpo !== null) $o[CURLOPT_POSTFIELDS] = $corpo;
  curl_setopt_array($ch, $o);
  $b = curl_exec($ch); $c = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE); $t = (string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE); curl_close($ch);
  return ['code' => $c, 'body' => $b === false ? '' : $b, 'tipo' => $t];
}

/* CORS */
$origem = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origem && in_array($origem, $CFG['origens'], true)) {
  header('Access-Control-Allow-Origin: ' . $origem); header('Vary: Origin');
  header('Access-Control-Allow-Headers: Authorization, Content-Type'); header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

/* Supabase: confere o login e se é equipe (admin/gestor) */
function equipe(): array {
  global $CFG;
  $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
  if (!preg_match('/^Bearer\s+(\S+)$/', $h, $m)) falha(401, 'Faça login novamente.');
  $r = http('GET', $CFG['supabase_url'] . '/auth/v1/user', ['apikey: ' . $CFG['supabase_key'], 'Authorization: Bearer ' . $m[1]]);
  $u = json_decode($r['body'], true);
  if ($r['code'] !== 200 || empty($u['id'])) falha(401, 'Sessão expirada. Faça login novamente.');
  $u = ['id' => $u['id'], 'token' => $m[1]];
  $p = rest($u, 'perfis?id=eq.' . $u['id'] . '&select=tipo,nivel_eq,ativo,nome');
  if (($p[0]['tipo'] ?? '') !== 'equipe' || empty($p[0]['ativo']) || !in_array($p[0]['nivel_eq'] ?? '', ['admin', 'gestor'], true)) falha(403, 'Só administradores e gestores da RQ enviam contratos.');
  return $u + ['nome' => $p[0]['nome'] ?? ''];
}
function rest(array $u, string $caminho): array {
  global $CFG;
  $r = http('GET', $CFG['supabase_url'] . '/rest/v1/' . $caminho, ['apikey: ' . $CFG['supabase_key'], 'Authorization: Bearer ' . $u['token'], 'Accept: application/json']);
  if ($r['code'] !== 200) falha(502, 'Não consegui consultar o cadastro (' . $r['code'] . ').');
  return json_decode($r['body'], true) ?: [];
}

/* Clicksign */
function cs(string $metodo, string $caminho, ?array $corpo = null): array {
  global $CFG;
  $base = $CFG['hosts'][$CFG['clicksign']['ambiente'] === 'producao' ? 'producao' : 'sandbox'];
  $r = http($metodo, $base . $caminho, ['Authorization: ' . $CFG['clicksign']['token'], 'Content-Type: application/vnd.api+json', 'Accept: application/vnd.api+json'], $corpo === null ? null : json_encode($corpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
  $j = json_decode($r['body'], true) ?: [];
  if ($r['code'] < 200 || $r['code'] >= 300) {
    $det = $j['errors'][0]['detail'] ?? ($j['errors'][0]['title'] ?? ('HTTP ' . $r['code']));
    falha(502, 'O Clicksign recusou: ' . $det);
  }
  return $j;
}

/* PDF simples do contrato (texto puro, Helvetica, A4) — sem bibliotecas externas */
function pdf_texto(string $titulo, string $texto, string $rodape): string {
  $conv = function (string $s): string { $s = (string) @iconv('UTF-8', 'Windows-1252//TRANSLIT', $s); return strtr($s, ['\\' => '\\\\', '(' => '\\(', ')' => '\\)', "\r" => '']); };
  $larg = function (string $s, float $tam): float { return strlen((string) @iconv('UTF-8', 'Windows-1252//TRANSLIT', $s)) * $tam * 0.5; };
  $linhas = [];
  foreach (preg_split('/\R/u', $texto) as $par) {
    $par = rtrim($par);
    if ($par === '') { $linhas[] = ''; continue; }
    $atual = '';
    foreach (preg_split('/ +/u', $par) as $p) {
      $teste = $atual === '' ? $p : $atual . ' ' . $p;
      if ($larg($teste, 10.5) > 480 && $atual !== '') { $linhas[] = $atual; $atual = $p; } else { $atual = $teste; }
    }
    $linhas[] = $atual;
  }
  $porPag = 58; $pags = array_chunk($linhas, $porPag) ?: [[]]; $n = count($pags);
  $objs = []; $kids = [];
  $objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  $objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  $objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  $id = 5;
  foreach ($pags as $i => $pl) {
    $s = "0.082 0.192 0.341 rg BT /F2 15 Tf 56 800 Td (RQ CONTABILIDADE EMPRESARIAL) Tj ET\n";
    $s .= "0.988 0.502 0.212 RG 2 w 56 790 m 539 790 l S\n";
    $s .= "0 0 0 rg BT /F2 11 Tf 56 772 Td (" . $conv($titulo) . ") Tj ET\n";
    $y = 750;
    foreach ($pl as $l) { if ($l !== '') $s .= 'BT /F1 10.5 Tf 56 ' . $y . ' Td (' . $conv($l) . ") Tj ET\n"; $y -= 12.4; }
    $s .= "0.47 0.46 0.47 rg BT /F1 8 Tf 56 30 Td (" . $conv($rodape . ' - página ' . ($i + 1) . ' de ' . $n) . ") Tj ET\n";
    $cont = $id++; $pg = $id++;
    $objs[$cont] = '<< /Length ' . strlen($s) . " >>\nstream\n" . $s . "endstream";
    $objs[$pg] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' . $cont . ' 0 R >>';
    $kids[] = $pg . ' 0 R';
  }
  $objs[2] = '<< /Type /Pages /Kids [' . implode(' ', $kids) . '] /Count ' . $n . ' >>';
  ksort($objs);
  $out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"; $off = [];
  foreach ($objs as $k => $o) { $off[$k] = strlen($out); $out .= $k . " 0 obj\n" . $o . "\nendobj\n"; }
  $x = strlen($out); $max = max(array_keys($objs));
  $out .= "xref\n0 " . ($max + 1) . "\n0000000000 65535 f \n";
  for ($k = 1; $k <= $max; $k++) $out .= sprintf("%010d 00000 n \n", $off[$k] ?? 0);
  $out .= "trailer\n<< /Size " . ($max + 1) . " /Root 1 0 R >>\nstartxref\n" . $x . "\n%%EOF";
  return $out;
}

/* chave também pode ficar num arquivo de texto puro, fora da pasta pública: ~/rq_clicksign/token.txt */
if (trim((string) $CFG['clicksign']['token']) === '') {
  $casa = (function_exists('posix_getpwuid') && function_exists('posix_geteuid')) ? (string) ((posix_getpwuid(posix_geteuid()) ?: [])['dir'] ?? '') : '';
  if ($casa === '') $casa = dirname(__DIR__, 2);
  $f = $casa . '/rq_clicksign/token.txt';
  if (is_file($f)) $CFG['clicksign']['token'] = preg_replace('/[^A-Za-z0-9_-]/', '', (string) file_get_contents($f));
  if (is_file($casa . '/rq_clicksign/sandbox.txt')) $CFG['clicksign']['ambiente'] = 'sandbox';
}

/* ---------------- ações ---------------- */
$acao = $_GET['acao'] ?? '';
$conf = trim((string) $CFG['clicksign']['token']) !== '';

if ($acao === 'status' && isset($_GET['testar']) && $conf) {
  $base = $CFG['hosts'][$CFG['clicksign']['ambiente'] === 'producao' ? 'producao' : 'sandbox'];
  $r = http('GET', $base . '/envelopes?page[size]=1', ['Authorization: ' . $CFG['clicksign']['token'], 'Accept: application/vnd.api+json']);
  resp(200, ['ok' => true, 'chave_aceita' => $r['code'] === 200, 'http' => $r['code']]);
}
if ($acao === 'status') resp(200, ['ok' => true, 'configurado' => $conf, 'config_erro' => $CFG_ERRO, 'ambiente' => $CFG['clicksign']['ambiente'] === 'producao' ? 'producao' : 'sandbox', 'curl' => function_exists('curl_init'), 'iconv' => function_exists('iconv')]);
if (!$conf) falha(503, 'O Clicksign ainda não foi configurado no serviço.');
$u = equipe();
$in = json_decode((string) file_get_contents('php://input'), true) ?: [];

if ($acao === 'enviar') {
  $cid = (string) ($in['contrato'] ?? '');
  if (!preg_match('/^[0-9a-f-]{36}$/i', $cid)) falha(400, 'Contrato inválido.');
  $nome = trim(preg_replace('/\s+/', ' ', (string) ($in['nome'] ?? '')));
  $email = trim((string) ($in['email'] ?? ''));
  if (count(explode(' ', $nome)) < 2) falha(400, 'Informe nome e sobrenome de quem assina pelo cliente.');
  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) falha(400, 'E-mail de quem assina pelo cliente inválido.');
  $k = rest($u, 'contratos?id=eq.' . $cid . '&select=id,status,texto,enviado_hash,empresa_id,empresas(razao_social)');
  if (!$k) falha(404, 'Contrato não encontrado.');
  $k = $k[0];
  if ($k['status'] !== 'enviado') falha(409, 'Salve o contrato como enviado antes de mandar ao Clicksign.');
  if ($k['enviado_hash'] && hash('sha256', $k['texto']) !== $k['enviado_hash']) falha(409, 'O texto mudou depois do envio. Salve de novo.');
  $emp = $k['empresas']['razao_social'] ?? 'Cliente';
  $pdf = pdf_texto('Contrato de Prestação de Serviços Contábeis — ' . $emp, (string) $k['texto'], 'RQ Contabilidade Empresarial Ltda - CNPJ 18.999.929/0001-31 - Contrato ' . $k['id']);
  $env = cs('POST', '/envelopes', ['data' => ['type' => 'envelopes', 'attributes' => [
    'name' => mb_substr('Contrato RQ — ' . $emp, 0, 90), 'locale' => 'pt-BR', 'auto_close' => true, 'remind_interval' => 3, 'block_after_refusal' => true,
    'deadline_at' => date('c', strtotime('+30 days')), 'default_subject' => mb_substr('Contrato de prestação de serviços — RQ Contabilidade', 0, 100),
    'default_message' => 'Olá! Segue o contrato de prestação de serviços contábeis da ' . $emp . ' com a RQ Contabilidade Empresarial para assinatura eletrônica.']]]);
  $eid = $env['data']['id'];
  $doc = cs('POST', '/envelopes/' . $eid . '/documents', ['data' => ['type' => 'documents', 'attributes' => [
    'filename' => 'Contrato_RQ_' . preg_replace('/[^A-Za-z0-9]+/', '_', (string) @iconv('UTF-8', 'ASCII//TRANSLIT', $emp)) . '.pdf',
    'content_base64' => 'data:application/pdf;base64,' . base64_encode($pdf), 'metadata' => ['contrato' => $k['id']]]]]);
  $did = $doc['data']['id'];
  $quem = array_merge([['nome' => $nome, 'email' => $email]], (array) $CFG['clicksign']['signatarios_rq']);
  foreach ($quem as $q) {
    if (empty($q['email'])) continue;
    $s = cs('POST', '/envelopes/' . $eid . '/signers', ['data' => ['type' => 'signers', 'attributes' => [
      'name' => $q['nome'], 'email' => $q['email'], 'has_documentation' => false, 'refusable' => true,
      'communicate_events' => ['signature_request' => 'email', 'signature_reminder' => 'email', 'document_signed' => 'email']]]]);
    $sid = $s['data']['id'];
    foreach ([['action' => 'agree', 'role' => 'sign'], ['action' => 'provide_evidence', 'auth' => 'email']] as $req) {
      cs('POST', '/envelopes/' . $eid . '/requirements', ['data' => ['type' => 'requirements', 'attributes' => $req, 'relationships' => [
        'document' => ['data' => ['type' => 'documents', 'id' => $did]], 'signer' => ['data' => ['type' => 'signers', 'id' => $sid]]]]]);
    }
  }
  cs('PATCH', '/envelopes/' . $eid, ['data' => ['id' => $eid, 'type' => 'envelopes', 'attributes' => ['status' => 'running']]]);
  cs('POST', '/envelopes/' . $eid . '/notifications', ['data' => ['type' => 'notifications']]);
  resp(200, ['ok' => true, 'envelope' => $eid, 'documento' => $did, 'hash' => hash('sha256', $k['texto'])]);
}

if ($acao === 'consultar' || $acao === 'baixar') {
  $eid = (string) ($in['envelope'] ?? ($_GET['envelope'] ?? ''));
  if (!preg_match('/^[0-9a-f-]{36}$/i', $eid)) falha(400, 'Envelope inválido.');
  $k = rest($u, 'contratos?clicksign_envelope=eq.' . $eid . '&select=id');
  if (!$k) falha(404, 'Envelope não pertence a um contrato da RQ.');
  $env = cs('GET', '/envelopes/' . $eid);
  $docs = cs('GET', '/envelopes/' . $eid . '/documents');
  $sig = cs('GET', '/envelopes/' . $eid . '/signers');
  $st = $env['data']['attributes']['status'] ?? '';
  $d0 = $docs['data'][0] ?? [];
  if ($acao === 'baixar') {
    $url = $d0['links']['files']['signed'] ?? '';
    if (!$url) falha(409, 'O documento ainda não foi assinado por todos.');
    $r = http('GET', $url);
    if ($r['code'] !== 200) falha(502, 'Não consegui baixar o PDF assinado.');
    header('Content-Type: application/pdf'); header('Content-Disposition: attachment; filename="Contrato_RQ_assinado.pdf"'); echo $r['body']; exit;
  }
  resp(200, ['ok' => true, 'status' => $st, 'finalizado' => in_array($st, ['closed', 'finished'], true), 'cancelado' => in_array($st, ['canceled', 'cancelled', 'refused'], true),
    'assinado_em' => $d0['attributes']['updated_at'] ?? null,
    'signatarios' => array_map(function ($s) { return ['nome' => $s['attributes']['name'] ?? '', 'email' => $s['attributes']['email'] ?? '']; }, $sig['data'] ?? [])]);
}
falha(400, 'Ação desconhecida.');
