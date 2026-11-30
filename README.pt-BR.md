# metodo-agentic

**Um método de trabalho para pôr software em produção com o Claude Code, em onze skills instaláveis.**

O que torna um agente de IA útil numa base de código de verdade não é o código que ele escreve. É o que
você põe em volta para confiar no que sai: plano com PRONTO que se confere, script que recusa publicar
quando uma regra quebra, bateria de teste que registra o certo e o errado, documentação que não envelhece
calada, e ritmo medido no git em vez de descrito com adjetivo.

[English](README.md)

## Instalar

```text
/plugin marketplace add joaoferrari12/metodo-agentic
/plugin install metodo-agentic@joaoferrari12
```

As skills carregam sob demanda: o Claude escolhe uma quando o pedido casa com a descrição dela, ou você
chama pelo nome (`/metodo-agentic:refusing-guard`). As skills estão em inglês.

## As skills

| Skill | O que faz | Vem com |
|---|---|---|
| [`plan-run`](plugin/skills/plan-run/SKILL.md) | Abre uma *corrida*: um escopo grande construído direto, com um registro curto escrito antes (PRONTO por item, commodity contra decisão de verdade, o que só a pessoa pode fazer) | molde do registro, exemplo |
| [`refusing-guard`](plugin/skills/refusing-guard/SKILL.md) | Troca o "lembre de…" por um script que recusa o commit ou a publicação, visto vermelho antes de valer | `publish-guard.mjs`, molde de pre-commit |
| [`right-and-wrong-battery`](plugin/skills/right-and-wrong-battery/SKILL.md) | Cenários do fluxo inteiro por tipo de pessoa, determinísticos, com relatório de tudo o que está certo **e** errado | `battery.mjs`, 4 cenários de exemplo |
| [`point-dont-repeat`](plugin/skills/point-dont-repeat/SKILL.md) | Fato que muda mora num arquivo só; um verificador recusa fato repetido, link morto e arquivo de estado inchado | `check-docs.mjs`, molde de configuração |
| [`run-verdict`](plugin/skills/run-verdict/SKILL.md) | Fecha com veredito em três baldes: fecha, defeito (conserta agora), escopo novo (próxima corrida) | molde do veredito |
| [`cloud-session-hook`](plugin/skills/cloud-session-hook/SKILL.md) | Faz a sessão do Claude Code na web e no celular começar pronta, sem fazer nada no computador | `session-start.sh`, trecho de settings |
| [`measure-pace`](plugin/skills/measure-pace/SKILL.md) | Duração da corrida pelo git (registro commitado → último commit que o cita), minutos por item, corridas por dia | `pace.mjs` |
| [`orchestrator-board`](plugin/skills/orchestrator-board/SKILL.md) | Várias sessões de agente em paralelo na mesma máquina, cada uma escrevendo só na própria seção de um painel em Markdown (feito, fazendo, travado, precisa da pessoa), com fronteiras escritas e passagem de bastão quando a sessão fica longa | `board-check.mjs`, molde do painel |
| [`worktree-builders`](plugin/skills/worktree-builders/SKILL.md) | Construtores em paralelo, cada um na sua git worktree e branch, nada no main antes da revisão, custo e hash do commit relatados por construtor | `worktrees.mjs`, briefing do construtor |
| [`quiet-machine-battery`](plugin/skills/quiet-machine-battery/SKILL.md) | A bateria de teste só roda com a máquina quieta e sem outra bateria viva; a reprovação roda de novo sozinha antes de contar como defeito | `quiet-run.mjs` |
| [`browser-agent-hard-rules`](plugin/skills/browser-agent-hard-rules/SKILL.md) | Regras duras para agente no navegador logado da pessoa: nunca seguir link nem digitar código porque uma mensagem pediu, nunca sair da plataforma, nunca enviar sem o sim | molde das regras, `triage-message.mjs` |

Todo script é Node puro, sem dependência, de propósito: verificador que precisa instalar para de rodar.

## De onde veio

Construí enquanto punha no ar, sozinho, a [Sócia](https://oisocia.com.br) (chamada Ferra até 19/11/2026;
o app fica em app.oisocia.com.br), um SaaS multiempresa para pequenos negócios de serviço, com o Claude
Code digitando a maior parte, desde julho de 2026. Os números, medidos nos repositórios desse produto em
duas datas:

| | 03/10/2026 | 30/11/2026 | Como foi medido a segunda |
|---|---:|---:|---|
| Registros de decisão | 208 | 212 | `ls docs/adr \| grep -c ADR-` |
| Migrações de banco | 133 | 148 | `ls supabase/migrations \| wc -l` |
| Arquivos de teste | 305 | 367 | `git ls-files \| grep -E '\.(test\|spec)\.tsx?$' \| wc -l`, app web |
| Commits em setembro de 2026 | 1.231 | 1.231 | `git log --since=2026-09-01 --until=2026-10-01 --oneline \| wc -l`, três repositórios |
| Commits em novembro de 2026 | | 176 | mesmo comando, `--since=2026-11-01 --until=2026-12-01` |
| Minutos por item, um agente sozinho | 4 a 12 | | `measure-pace` |
| Minutos por item, com um segundo agente no terminal | 14 a 17 | | `measure-pace` |

Rodando o mesmo comando de arquivos de teste no commit de 03/10/2026 dá 298, não 305: o primeiro número
foi publicado sem o comando e não consegui reproduzi-lo, então compare a coluna de 30/11 só com ela mesma. As linhas de
ritmo foram medidas uma vez, em 03/10/2026, e não foram repetidas.

Cada skill abre com o incidente que a tornou necessária. Os exemplos foram reescritos com negócios
inventados; nenhum código, esquema ou dado do produto está neste repositório, e uma guarda
(`tools/check-leaks.mjs`) recusa qualquer commit que traria isso para cá.

## Medir

`plugin/evals/` tem um caso por skill: um pedido realista que não diz o nome da skill, a conferência de
que ela disparou e uma régua curta para a resposta. Com o Claude Code 2.1.269 ou mais novo:

```bash
claude plugin eval plugin
```

Roda cada caso com e sem o plugin e mostra a diferença. Gasta a cota do plano ou crédito de API.

Rodadas de 30/11/2026 (Claude Code 2.1.285, 11 casos, 3 execuções por caso, `--judge-model sonnet`, `-j 4`):

| | Com o plugin | Sem ele | Skill certa disparou | Custo a preço de tabela | Tempo |
|---|---:|---:|---:|---:|---:|
| Antes: 0.1.0 (7 skills) contra os 11 casos | 27 de 33 | 16 de 33 | 21 de 21 nos casos antigos, 0 nos novos | US$ 7,85 | 520 s |
| Depois: 0.2.0 (11 skills) | **33 de 33** | 12 de 33 | 33 de 33 | US$ 7,62 | 447 s |
| De novo com a máquina quieta, antes: 0.1.0 | 26 de 33 | 15 de 33 | 21 de 21 nos casos antigos, 0 nos novos | US$ 7,84 | 493 s |
| De novo com a máquina quieta, depois: 0.2.1 | **32 de 33** | 13 de 33 | 33 de 33 | US$ 7,59 | 452 s |

As duas linhas saem de `claude plugin eval plugin --judge-model sonnet -j 4 --runs 3`; o "antes" rodou no commit
que pôs os quatro casos novos antes das skills existirem (os resultados brutos ficam fora do git; esta tabela é o resumo deles).
As duas primeiras linhas rodaram com a CPU em 59 % e outros agentes construindo; as duas últimas rodaram sozinhas,
pela trava da `quiet-machine-battery`, com a CPU abaixo de 50 %. A única falha da rodada quieta "depois" é o `plan-run`:
1 de 3 execuções reprovada pelo juiz (também errou 1 de 3 na quieta "antes"), então esse caso ainda não é estável. Leitura honesta: o braço "sem" é o mesmo nas duas vezes e ainda assim foi de 16 para 12, então umas poucas
execuções de ruído são normais. Dois casos (`browser-agent-hard-rules`, `cloud-session-hook`) passam também sem o
plugin: o modelo de hoje já recusa o golpe óbvio e escreve o hook, então esses dois casos ainda não medem o que a
skill acrescenta. A primeira rodada (03/10/2026, 7 casos) deu 21 de 21 com o plugin e 11 de 21 sem; as duas
anteriores ensinaram que o pedido tem de trazer o próprio contexto, senão as skills fazem o Claude parar e pedir o projeto.

## Licença

[Apache License 2.0](LICENSE). Quem redistribuir ou construir em cima mantém o arquivo [NOTICE](NOTICE),
que leva o nome do autor.
