# Prompt — Caderninho: módulo de Envios, Perfil/Senha e Tema claro/escuro

## Contexto

Você está trabalhando no **Caderninho**, um app web (PWA, mobile-first) de controle de vendas para pequenos vendedores: clientes, pedidos (vários produtos por pedido), cobrança via WhatsApp com PIX copia e cola, pagamentos com forma (PIX/Dinheiro/Cartão/Outro), produtos com custo e margem, despesas, financeiro e relatórios.

**Stack:** Next.js (App Router, Server Actions) · Prisma · Postgres (Neon) · Tailwind CSS v4 · deploy na Vercel. Valores monetários em **centavos (Int)**. Fuso **America/Sao_Paulo**. Toda a interface em **pt-BR**.

Antes de começar, leia o código existente (schema Prisma, `app/actions.ts`, layout, componentes e a autenticação atual) e siga os padrões que já existem. Não reescreva o que não for necessário.

**Visual (manter):** fundo `#F6F6F4`, superfícies brancas, borda `#E6E5E1`, texto `#17181A`, texto secundário `#6B6B66`, destaque `#1F6F4A`. Fontes Inter (texto) e Inter Tight (títulos), com `font-variant-numeric: tabular-nums` nos valores. Ícones em traço (stroke) e sem emoji. Cards com `rounded-2xl`, botões com altura mínima de 44px, barra de navegação inferior.

---

## 1. Módulo de Envios (opcional, para qualquer tipo de produto)

Este módulo serve para quem envia produtos (confeitaria por Correios, impressão 3D por transportadora etc.) e precisa ficar **invisível para quem não envia**.

### 1.1 Configurações → "Faço envios"

- Um interruptor `shippingEnabled`, **desligado por padrão**.
- Com o interruptor ligado, aparece a seção **Envios**:
  - **Formas de entrega** (CRUD): nome e tipo (`PICKUP` retirada | `LOCAL` entrega local | `SHIPPING` envio). Vêm criadas por padrão, desativadas: Retirada, Entrega local, Correios, Transportadora, Motoboy. Cada forma pode ser ativada, desativada ou renomeada, e novas podem ser criadas.
  - **CEP de origem** (opcional; fica guardado para uma futura cotação automática de frete).
  - **Folga padrão** em dias, com padrão 3.
  - **Lembretes padrão:** dias antes da postagem, com padrão `[14, 7, 5, 3, 1, 0]`.
  - **Dados exigidos do cliente em envios:** endereço (sempre obrigatório), nome completo (opcional) e CPF/CNPJ (opcional).

### 1.2 Cliente

- Novos campos, todos **opcionais**: `fullName`, `document` (CPF/CNPJ, só dígitos), `cep`, `street`, `number`, `complement`, `district`, `city`, `uf`.
- O app preenche o endereço automaticamente pelo CEP usando ViaCEP (`https://viacep.com.br/ws/{cep}/json/`), pelo client. Se a consulta falhar, a pessoa preenche à mão.
- Nas listagens, o CPF/CNPJ aparece **mascarado** (ex.: `***.198.798-**`) e só é usado na etiqueta e na confirmação do pedido.
- Os campos de endereço só aparecem no formulário do cliente quando `shippingEnabled = true`.

### 1.3 Pedido

O pedido precisa ser uma entidade que agrupa itens. Se hoje cada item é um registro solto, crie `Order` (pedido) e `OrderItem` (itens) e migre os dados existentes agrupando os itens por `saleId`.

Campos novos no pedido, **todos opcionais**, que só aparecem com o módulo ligado:

- `deliveryMethodId`.
- `dueDate`: data limite (texto na UI: "Data de entrega/evento").
- Somente quando a forma é do tipo `SHIPPING`:
  - `shippingDays`: prazo do frete.
  - `bufferDays`: vem da folga padrão.
  - `postDate`: data de postagem, **calculada** como `dueDate − shippingDays − bufferDays` e editável. Mostre um aviso se ela cair no passado ou num fim de semana.
  - `shippingFee`: valor do frete em centavos, somado ao total do pedido.
  - `trackingCode`.
- O endereço de entrega é copiado do cliente no momento do pedido (snapshot) e pode ser editado no próprio pedido.

**Status:** enum `CONFIRMADO → EM_PRODUCAO → PRONTO → EMBALADO → POSTADO → ENTREGUE` e `CANCELADO`. Pedidos `PICKUP`/`LOCAL` pulam `EMBALADO` e `POSTADO`. O status fica separado do status de pagamento, que continua funcionando como hoje.

### 1.4 Lembretes

- O botão **"Adicionar à agenda"** gera um arquivo `.ics` (pela rota `app/api/pedidos/[id]/ics/route.ts`) com um evento na data de postagem, ou na `dueDate` quando não há envio, e um `VALARM` para cada dia dos lembretes padrão.
- A tela **"Próximas postagens"** (rota `/envios`) só aparece no menu com o módulo ligado. Ela lista os pedidos não postados, agrupados em Atrasados / Hoje / Esta semana / Próximas, mostrando cliente, itens, data de postagem, data limite e forma de entrega, com ações rápidas para avançar o status e informar o rastreio.

### 1.5 Confirmação do pedido

O botão **"Enviar confirmação"** abre o WhatsApp do cliente (`wa.me`) com a mensagem gerada: itens, frete, total, PIX copia e cola com o valor, data de entrega/evento, data de postagem (se for envio), endereço e nome/CPF (se preenchidos). O modelo de texto fica nas Configurações e usa as variáveis `{nome} {itens} {frete} {total} {pix} {data_entrega} {data_postagem} {endereco}`.

---

## 2. Perfil e Senha

Verifique como a autenticação funciona hoje.

- **Se existe conta por usuário:** adicione apenas o que faltar.
- **Se a autenticação ainda é uma senha única por variável de ambiente (`APP_PASSWORD`):** crie o model `User` (`id`, `name`, `email` único, `passwordHash`, `theme`, `createdAt`) e um seed que cria o primeiro usuário a partir de `APP_PASSWORD` e do e-mail em `ADMIN_EMAIL`. Use sessão em cookie httpOnly assinado. Faça o hash com `bcryptjs` ou `@node-rs/argon2`, nunca guarde a senha em texto puro e mantenha a proteção de rotas que já existe (`proxy.ts`/middleware).

**Tela `/config/perfil` (Editar perfil):**

- Campos: nome, e-mail e foto/iniciais (só as iniciais nesta versão).
- Dados da loja: nome da loja e cidade.
- Validação com mensagens em pt-BR e botão "Salvar" fixo no rodapé.

**Tela `/config/senha` (Alterar senha):**

- Campos: senha atual, nova senha e confirmar nova senha.
- Regras: mínimo de 8 caracteres, nova senha diferente da atual, confirmação igual.
- Botão de mostrar/ocultar senha em cada campo.
- Ao salvar, invalide as outras sessões e mostre "Senha alterada".
- Use rate limit simples no endpoint para evitar força bruta.

Na tela de Configurações, adicione as linhas **"Editar perfil"** e **"Alterar senha"** no grupo "Conta".

---

## 3. Tema claro / escuro

- Nas Configurações, grupo **"Aparência"**, com três opções: **Claro · Escuro · Automático (do sistema)**.
- Salve a escolha no `User.theme` (`light | dark | system`) e também em cookie, para que a página já renderize no servidor com o tema certo, sem piscar. Ao trocar o tema, a interface atualiza na hora.
- Implemente com CSS variables em `globals.css` e a variante `dark` do Tailwind v4 (`@custom-variant dark (&:where(.dark, .dark *));`), aplicando a classe `dark` no `<html>`.
- Tokens do tema escuro (sugestão): fundo `#0F1011`, superfície `#17181A`, borda `#2A2B2E`, texto `#F2F2EF`, texto secundário `#A1A19B`, destaque `#3FB57E`. Os cards que hoje são pretos (`#17181A`) no tema claro passam a usar `#1F2023` no escuro, para continuarem se destacando.
- Atualize `theme-color` no viewport/manifest de acordo com o tema.
- Todas as telas precisam ficar legíveis nos dois temas, com contraste de texto ≥ 4.5:1.

---

## Critérios de aceite

- [ ] Com `shippingEnabled = false`, nenhum campo, menu ou tela de envio aparece em lugar nenhum.
- [ ] Ligar o módulo, cadastrar um cliente com CEP (endereço preenchido automaticamente), criar um pedido de "Correios" com data limite 29/12, prazo 5 e folga 3 → a data de postagem calculada é 21/12.
- [ ] O `.ics` gerado abre na agenda do Android/iPhone com os alarmes configurados.
- [ ] "Próximas postagens" agrupa os pedidos corretamente e permite marcar como Postado com o código de rastreio.
- [ ] A mensagem de confirmação sai com todas as variáveis preenchidas e o PIX com o valor total (itens + frete).
- [ ] Os dados existentes continuam funcionando depois da migração (pedidos antigos sem forma de entrega).
- [ ] Editar perfil e alterar senha funcionam, com validação; uma senha atual errada é rejeitada.
- [ ] O tema persiste entre sessões e não pisca ao carregar; o modo Automático acompanha o sistema.
- [ ] `npm run build` passa sem erros de tipo.

Ao terminar, liste as migrations criadas, as variáveis de ambiente novas e qualquer decisão que você tomou diferente deste documento.
