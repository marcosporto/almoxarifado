# Foto do item direto pela câmera

No celular, o botão de foto abria o armazenamento: `multiple` faz o navegador ignorar `capture`.

- **CAM-01** WHEN o usuário toca no botão de câmera do cartão THEN o app SHALL abrir a câmera
  traseira (`capture="environment"`, sem `multiple`).
- **CAM-02** WHEN o usuário toca no botão de galeria do cartão THEN o app SHALL permitir
  escolher uma ou mais imagens salvas no aparelho.
