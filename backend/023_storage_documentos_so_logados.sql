-- 023: as regras do bucket 'documentos' (portal do cliente) passam a valer só para usuários logados.
-- Antes valiam também para visitantes sem login e davam erro "permission denied for table documentos",
-- o que bloqueava o download e o envio de arquivos pelo link do Societário (/acompanhe).
alter policy sto_sel on storage.objects to authenticated;
alter policy sto_ins on storage.objects to authenticated;
alter policy sto_del on storage.objects to authenticated;
