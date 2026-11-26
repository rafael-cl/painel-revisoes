# Painel de Revisões

App web pessoal para organizar revisões com repetição espaçada para concursos públicos.
Cada PDF terminado vira um assunto que passa por R1, R2, R3 e R4 e depois entra no bloco misto semanal.

## O que o app faz

- **Fila de hoje**: revisões vencidas ou de hoje, do pior último acerto para o melhor. Para cada uma: etapa, instrução, lembrete da regra de acerto, atraso e os botões Registrar, Passar para amanhã e Editar.
- **Registrar** com prévia ao vivo ("78%. Passou! R3 em sáb 27/12.").
- **Desfazer** qualquer ação (botão no topo, no aviso ou Ctrl+Z).
- **Rodovia**: cada assunto com os marcos R1 a R4 e Misto, com filtro por matéria.
- **Agenda** dos próximos 14 dias, **Bloco misto** da semana com histórico e **Desempenho** por matéria.
- **Backup** em JSON (exportar e importar), compatível com a versão feita no claude.ai.
- Funciona offline e pode ser instalado na tela inicial (PWA). Tema claro e escuro automático.

## Regras

| Etapa | Quando | O que fazer |
|---|---|---|
| R1 | Sábado da semana em que terminou o PDF (sábado ou domingo: no mesmo dia) | Resumo + 30 a 40 questões |
| R2 | 7 dias depois de fazer a R1 | Resumo + 20 a 30 questões |
| R3 | 30 dias depois de fazer a R2 | Resumo + 20 questões de bancas variadas |
| R4 | 90 dias depois de fazer a R3 | Só questões, de 15 a 20 |

85% ou mais avança. De 70% a 84% avança com o lembrete "reveja no resumo o que errou". Abaixo de 70% repete a mesma etapa em 7 dias. As regras ficam em `src/regras/`, sem dependência da interface, e têm testes em Vitest.

## Rodar no PC

```powershell
npm install
npm run dev
```

Abra http://localhost:5173. Outros comandos: `npm test` (testes), `npm run build` (gera a pasta `dist`).

Sem configuração do Firebase o app roda no **modo local** (dados só neste navegador).

## Sincronizar PC e tablet (Firebase)

1. Crie um projeto em https://console.firebase.google.com (plano gratuito Spark).
2. Em **Authentication > Sign-in method**, ative o **Google**. Em **Authentication > Settings > Authorized domains**, adicione `SEU-USUARIO.github.io`.
3. Em **Firestore Database**, crie o banco e, na aba **Regras**, cole o conteúdo de `firestore.rules` e publique.
4. Em **Configurações do projeto > Seus apps**, crie um app Web e copie `apiKey`, `authDomain`, `projectId` e `appId`.
5. No PC: copie `.env.example` para `.env.local` e preencha.
6. No GitHub: crie as mesmas 4 variáveis em **Settings > Secrets and variables > Actions > Variables**.

Esses valores não são segredos. Quem protege os dados são as regras do Firestore.

## Publicar no GitHub Pages

O workflow `.github/workflows/deploy.yml` roda os testes, gera o site e publica a cada push na `main`.
No repositório, vá em **Settings > Pages** e escolha **Source: GitHub Actions**.
O endereço fica `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.
