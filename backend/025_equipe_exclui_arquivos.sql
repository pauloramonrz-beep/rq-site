-- Toda a equipe pode excluir arquivos que ela mesma gerencia (antes: só admin/gestor/analista;
-- para assistente o Storage recusava em silêncio e o arquivo "voltava").
alter policy sto_del on storage.objects
  using (bucket_id = 'documentos' and equipe_ve_empresa(((storage.foldername(name))[1])::uuid) and nivel_eq() is not null);
