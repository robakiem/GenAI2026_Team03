# Прогрес проєкту

[← до README](../README.md)

Кожен етап виконувався окремими промптами; результат попереднього етапу був вхідними даними для наступного. Промпти лежать у [prompts/](../prompts), результати — у [prompts/prompts results/](../prompts/prompts%20results), [docs/discovery/](discovery/README.md) (етап 2) і в цій папці `docs/`.

| Етап | Що зроблено | Промпт | Результат |
|---|---|---|---|
| **2** | **Дослідження аудиторії та ціннісна пропозиція** | | |
| 2.1 | Аналіз цільової аудиторії: сегменти, профілі користувачів, альтернативи | [2.1_audience_analysis_PROMPT.md](../prompts/2.1_audience_analysis_PROMPT.md) | [2.1_audience_analysis.md](discovery/2.1_audience_analysis.md) |
| 2.2 | Ціннісна пропозиція (Value Proposition Canvas): задачі, болі, вигоди й те, як Babki їх закриває | [2_2_value_proposition_PROMPT.md](../prompts/2_2_value_proposition_PROMPT.md) | [2.2_value_proposition.md](discovery/2.2_value_proposition.md), [канва](discovery/2.2_value_proposition_canvas.md) |
| 2.3 | Критичний аналіз ідеї: ШІ в ролі скептика й техліда шукає слабкі місця та ризики | [2.3_critical_analysis.md](../prompts/2.3_critical_analysis.md) | [2.3_critical_analysis.md](discovery/2.3_critical_analysis.md) |
| 2.4 | Висновки команди: що з критики приймаємо, що відкидаємо, скоригований обсяг MVP | — | [2.4_team_decisions.md](discovery/2.4_team_decisions.md) |
| **3** | **Вимоги до MVP** | | |
| 3.1 | Шлях користувача (Happy Path) Координатора | [3.1_user_journey.md](../prompts/3.1_user_journey.md) | [3.1_RESULT.md](../prompts/prompts%20results/3.1_RESULT.md) |
| 3.2 | Пул чернеток історій | [3.2_story_drafts.md](../prompts/3.2_story_drafts.md) | [3.2_RESULT.md](../prompts/prompts%20results/3.2_RESULT.md) |
| 3.3 | Карта історій і межа MVP | [3.3_story_mapping_scope.md](../prompts/3.3_story_mapping_scope.md) | [3.3_RESULT.md](../prompts/prompts%20results/3.3_RESULT.md) |
| 3.4 | Уточнення й декомпозиція історій MVP | [3.4_story_refinement_decomposition.md](../prompts/3.4_story_refinement_decomposition.md) | [3.4_RESULT.md](../prompts/prompts%20results/3.4_RESULT.md) |
| 3.5 | Критерії приймання (чекліст і Given-When-Then) | [3.5_acceptance_criteria.md](../prompts/3.5_acceptance_criteria.md) | [3.5_RESULT.md](../prompts/prompts%20results/3.5_RESULT.md), зведено в [docs/requirements.md](requirements.md) |
| **4** | **Технічна основа** | | |
| 4.1 | Технічний аналіз вимог (Requirements Digest) | [4.1_requirements_digest.md](../prompts/4.1_requirements_digest.md) | [docs/requirements-digest.md](requirements-digest.md) |
| 4.2 | Архітектурні рішення (ADR) | [4.2_adr_generation.md](../prompts/4.2_adr_generation.md) | [docs/adr/](adr/README.md) |
| 4.3 | Технічні контракти: схема даних, API, формат помилок | [4.3_technical_contracts.md](../prompts/4.3_technical_contracts.md) | [docs/technical-contracts.md](technical-contracts.md) |
| 4.4 | Каркас (Walking Skeleton) та інструкції для ШІ-асистента (AI-Harness) | [4.4_scaffolding_skeleton.md](../prompts/4.4_scaffolding_skeleton.md) | код у `apps/` і `packages/`, [CLAUDE.md](../CLAUDE.md) |
| **5** | **Наскрізний сценарій «Створити поїздку»** | | |
| 5.1 | Реалізація всіх шарів у гілці `feature/create-trip`: UI, бізнес-логіка, збереження в SQLite | [5.1_code_generation.md](../prompts/5.1_code_generation.md) | код у `apps/` і `packages/`, [як перевірити](../README.md#як-перевірити-роботу-програми) |
| 5.2 | Детерміновані перевірки: типи, ESLint, тести, збірка (`pnpm check`) | [5.2_fixing_and_refactoring.md](../prompts/5.2_fixing_and_refactoring.md) | там само |
| 5.3 | Код-рев'ю за допомогою ШІ (субагент [`code-reviewer`](../.claude/agents/code-reviewer.md)), виправлення зауважень і злиття в `main` | [5.3_ai_code_review.md](../prompts/5.3_ai_code_review.md) | [5.3_ai_code_review_RESULT.md](../prompts/prompts%20results/5.3_ai_code_review_RESULT.md), [PR #1](https://github.com/robakiem/GenAI2026_Team03/pull/1) |
| **6** | **Тестування з ШІ** | | |
| 6.1 | Тести від критеріїв приймання до коду (red → green, перевірка мутаціями), зріз «Витрати, підсумок, сторінка друга», новий візуальний стиль | [6.1_tests_from_requirements.md](../prompts/6.1_tests_from_requirements.md) | [6.1_RESULT.md](../prompts/prompts%20results/6.1_RESULT.md), код у `apps/` і `packages/` |
| 6.2 | Тестова стратегія проєкту | [6.2_testing_strategy.md](../prompts/6.2_testing_strategy.md) | [docs/testing-strategy.md](testing-strategy.md) |
| 6.3 | Аудит покриття, ручний чекліст на 360 px, виправлення 3 багів (спершу тест), рефлексія про помилки ШІ в тестах | [6.3_test_audit_and_bug_hunt.md](../prompts/6.3_test_audit_and_bug_hunt.md) | [docs/testing-report.md](testing-report.md), код у `apps/web` |
| **7** | **Завершення MVP (Feature Freeze)** | | |
| 7.1 | Доведення решти історій до робочого стану й злиття в наскрізний сценарій (оплата, підтвердження, закриття поїздки, обидва шляхи — акаунт і посилання); звірка з вимогами: що реалізовано повністю, що адаптовано і чому | [7.1_feature_freeze.md](../prompts/7.1_feature_freeze.md) | [7.1_RESULT.md](../prompts/prompts%20results/7.1_RESULT.md), код у `apps/` і `packages/`, гілка [`feature/mvp-settle-and-close`](https://github.com/robakiem/GenAI2026_Team03/tree/feature/mvp-settle-and-close) |
| **8** | **Підготовка до здачі** | | |
| 8.1 | README як вітрина продукту, ранні тексти перенесено в [docs/discovery/](discovery/README.md), інструкція запуску з нуля, `.env.example`, автоматичні демо-дані (`pnpm db:seed`) | — | [README.md](../README.md), `apps/api/src/seed/` |
