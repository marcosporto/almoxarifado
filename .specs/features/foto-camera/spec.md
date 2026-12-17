# Foto do item direto pela câmera

No celular, o botão de foto abria o armazenamento: `multiple` faz o navegador ignorar `capture`.

- **CAM-01** WHEN o usuário toca no botão de câmera do cartão THEN o app SHALL abrir a câmera
  traseira (`capture="environment"`, sem `multiple`).
- **CAM-02** (v57) WHEN o cartão do item é mostrado THEN o app SHALL oferecer só a câmera,
  sem botão de galeria (pedido do usuário).
- **CAM-03** WHEN o usuário toca em "Ler requisição por foto" THEN o app SHALL abrir a câmera.
