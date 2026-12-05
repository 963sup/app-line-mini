import { component, repositoryInterfaceSource, type ComponentDefinition } from './definition.ts'
import { useCaseSource } from '../use-case-template.ts'

const inbound = 'application/ports/in'
const outbound = 'application/ports/out'
const operation = `export type {{Name}}<Actor, Input, Result> = (actor: Actor, input: Input) => globalThis.Promise<Result>`

export const coreComponents: Record<string, ComponentDefinition> = {
  'application-port': component(
    inbound,
    '多個入口需要以同一個輸入與結果契約呼叫應用層能力。',
    '不同傳輸入口可呼叫同一個函式，且核心不匯入傳輸型別。',
    operation,
  ),
  'use-case-interface': component(
    inbound,
    '呼叫端需要一個具名用例的行為契約。',
    '同一組用例案例可透過 execute 執行，無須建立 UI 或 HTTP 伺服器。',
    `export interface {{Name}}<Actor, Input, Result> {
  execute(actor: Actor, input: Input): globalThis.Promise<Result>
}`,
  ),
  'command-port': component(
    inbound,
    '外部操作者需要發起具名寫入並觀察結果。',
    '傳入可信操作者與意圖；拒絕時保留原狀，成功回傳命令結果。',
    `export type {{Name}}<Actor, Command, Receipt> = (actor: Actor, command: Command) => globalThis.Promise<Receipt>`,
  ),
  'query-port': component(
    inbound,
    '外部操作者需要查詢可讀取的事實。',
    '相同資料與讀取權限產生相同投影，重讀不改變來源。',
    `export type {{Name}}<Actor, Criteria, View> = (actor: Actor, criteria: Criteria) => globalThis.Promise<View>`,
  ),

  'application-service': component(
    'application/services',
    '需要協調一組明確依賴以完成應用操作。',
    '組裝時注入必要能力；可用替代 Adapter 執行相同操作。',
    `export function create{{Name}}<Ports, Actor, Input, Result>(
  ports: Ports,
  handle: (ports: Ports, actor: Actor, input: Input) => globalThis.Promise<Result>,
) {
  return (actor: Actor, input: Input) => handle(ports, actor, input)
}`,
  ),
  'use-case': component(
    'application/use-cases',
    '一項具名使用者操作有自己的授權與完成條件。',
    '授權失敗後不呼叫業務操作；成功時傳回該操作的結果。',
    `export function create{{Name}}<Actor, Input, Result>(
  authorize: (actor: Actor, input: Input) => globalThis.Promise<void>,
  perform: (actor: Actor, input: Input) => globalThis.Promise<Result>,
) {
  return async (actor: Actor, input: Input) => {
    await authorize(actor, input)
    return perform(actor, input)
  }
}`,
  ),
  command: component(
    'application/commands',
    '領域接受會改變事實的具名意圖。',
    '執行前可填入用例所需的授權、不變量與輸出埠；提案預設拒絕執行。',
    useCaseSource(),
  ),
  query: component(
    'application/queries',
    '一項具名讀取根據操作者與查詢條件提供結果。',
    '可接入與授權範圍一致的讀取用例；提案預設沒有可發布的結果。',
    useCaseSource(),
  ),
  handler: component(
    'application/handlers',
    '具名輸入需要一個可替換的處理行為。',
    '呼叫者取得處理結果或實際錯誤。',
    operation,
  ),
  dto: component(
    'application/dto',
    '用例需要獨立於 HTTP 與儲存格式的資料邊界。',
    '消費者只能取得契約欄位；欄位形狀由呼叫端或具體用例指定。',
    `export type {{Name}}<Fields extends object> = globalThis.Readonly<Fields>`,
    { publicDataType: true },
  ),
  'application-mapper': component(
    'application/mappers',
    '用例邊界與領域的資料表達不同，需要明確轉譯。',
    '映射後保留識別與單位；輸入可重複轉換。',
    `export type {{Name}}<Source, Target> = (source: Source) => Target`,
  ),
  authorization: component(
    'application/policies',
    '操作的允許條件依操作者、資源與情境而變。',
    '拒絕時在資料異動前傳回錯誤；判斷可獨立測試。',
    `export function require{{Name}}<Actor, Resource, Context>(
  actor: Actor, resource: Resource, context: Context,
  allowed: (actor: Actor, resource: Resource, context: Context) => boolean,
): void {
  if (!allowed(actor, resource, context)) throw new Error('{{name}}: forbidden')
}`,
  ),
  validation: component(
    'application/validation',
    '外部輸入需要在進入用例時收斂為已驗證的型別。',
    '無效輸入會被拒絕；成功結果保有型別推導。',
    `export function parse{{Name}}<Value>(input: unknown, accepts: (input: unknown) => input is Value): Value {
  if (!accepts(input)) throw new Error('{{name}}: invalid input')
  return input
}`,
  ),
  'unit-of-work': component(
    outbound,
    '多個持久化操作需要共享同一次提交或回滾。',
    '具體 Adapter 必須用同一交易執行回呼，並在回呼失敗時回滾。',
    `export interface {{Name}}<Session> {
  run<Result>(work: (session: Session) => globalThis.Promise<Result>): globalThis.Promise<Result>
}`,
  ),
  'transaction-boundary': component(
    'application/transactions',
    '一個用例需要明確界定哪些步驟必須一起成功。',
    '所有交易步驟使用所注入的 Session；回呼拒絕時錯誤傳回 Adapter。',
    `export function create{{Name}}<Session>(
  run: <Result>(work: (session: Session) => globalThis.Promise<Result>) => globalThis.Promise<Result>,
) {
  return <Input, Result>(input: Input, work: (session: Session, input: Input) => globalThis.Promise<Result>) =>
    run(session => work(session, input))
}`,
  ),
  'process-manager': component(
    'application/process-managers',
    '跨步驟流程根據事件與既有進度決定後續命令。',
    '每次轉移回傳新進度和要派送的意圖，可測試重送與亂序事件。',
    `export type {{Name}}<State, Event, Command> = (
  state: globalThis.Readonly<State>,
  event: Event,
) => { state: State; commands: readonly Command[] }`,
  ),
  saga: component(
    'application/sagas',
    '跨交易步驟各自提交，需要為部分成功安排可重試的補償。',
    '每個已提交步驟傳回補償所需的收據；補償失敗可由呼叫端觀察並恢復。',
    `export interface {{Name}}<Input, Receipt> {
  execute(input: Input): globalThis.Promise<Receipt>
  compensate(receipt: Receipt): globalThis.Promise<void>
}`,
  ),
  idempotency: component(
    outbound,
    '同一個寫入意圖可能因重送或並行而重複提交。',
    '具體持久化實作以鍵及請求指紋辨別重送與衝突，將效果與收據原子提交。',
    `export interface {{Name}}<Key, Fingerprint, Receipt, Transaction> {
  executeOnce(
    key: Key,
    fingerprint: Fingerprint,
    work: (transaction: Transaction) => globalThis.Promise<Receipt>,
  ): globalThis.Promise<Receipt>
}`,
  ),
  'read-model': component(
    'application/read-models',
    '讀取需要一份按使用情境定義的欄位集合。',
    '讀取端可從權威事實重建同一份結果；投影欄位為唯讀。',
    `export type {{Name}}<Source, Fields extends keyof Source> = globalThis.Readonly<globalThis.Pick<Source, Fields>>`,
  ),
  projection: component(
    'application/projections',
    '有序來源事實需要轉成可重建的查詢資料。',
    '用同一初始狀態與事件序列可重建同一份投影。',
    `export function project{{Name}}<State, Event>(
  initial: State,
  events: globalThis.Iterable<Event>,
  apply: (state: State, event: Event) => State,
): State {
  let current = initial
  for (const event of events) current = apply(current, event)
  return current
}`,
  ),
  'event-handler': component(
    'application/event-handlers',
    '應用層需要對已發生的業務事實採取動作。',
    '依事件識別驗證重送；失敗傳回投遞端，由其決定重試。',
    `export type {{Name}}<Event> = (event: Event) => globalThis.Promise<void>`,
  ),

  aggregate: component(
    'domain/aggregates',
    '多項資料需要由同一組規則維護一致。',
    '以不可變快照與純函式計算候選狀態。規則失敗時保留原快照。',
    `export function transition{{Name}}<State, Intent>(
  state: globalThis.Readonly<State>, intent: Intent,
  decide: (state: globalThis.Readonly<State>, intent: Intent) => State,
  validate: (candidate: globalThis.Readonly<State>) => void,
): State {
  const candidate = decide(state, intent)
  validate(candidate)
  return candidate
}`,
  ),
  'aggregate-root': component(
    'domain/aggregates',
    '聚合需要以根實體識別並控管狀態替換。',
    '快照函式隔離讀寫狀態。初始與變更後狀態通過規則，失敗保留原狀與根識別。',
    `export function create{{Name}}<Id, State>(id: Id, initial: State,
  snapshot: (state: globalThis.NoInfer<State>) => globalThis.NoInfer<State>,
  validate: (state: globalThis.Readonly<State>) => void,
) {
  let current = snapshot(initial)
  validate(current)
  return {
    get id() { return id },
    get state(): globalThis.Readonly<State> { return snapshot(current) },
    change(decide: (state: globalThis.Readonly<State>) => State): void {
      const candidate = snapshot(decide(snapshot(current)))
      validate(candidate)
      current = candidate
    },
  }
}`,
  ),
  entity: component(
    'domain/entities',
    '屬性可以改變，個體仍以穩定識別保持連續性。',
    '對同一型別的兩個實體，比對身分而非屬性。',
    `export interface {{Name}}<Id> { readonly id: Id }

export function same{{Name}}<Id>(left: { readonly id: Id }, right: { readonly id: Id }, equalId: (a: Id, b: Id) => boolean): boolean {
  return equalId(left.id, right.id)
}`,
  ),
  'value-object': component(
    'domain/value-objects',
    '概念以正規化後的值決定相等性，建立時必須保護有效範圍。',
    '正規化函式拒絕無效值並交付不可變的值；兩個獨立建構結果可按值比較。',
    `export function define{{Name}}<Input, Value>(
  normalize: (input: Input) => Value,
  equal: (left: Value, right: Value) => boolean,
) {
  return {
    create(input: Input) { return Object.freeze({ value: normalize(input) }) },
    equals(left: { readonly value: Value }, right: { readonly value: Value }) {
      return equal(left.value, right.value)
    },
  }
}`,
  ),
  invariant: component(
    'domain/invariants',
    '跨狀態轉移皆須成立的條件需要單獨命名。',
    '對違規狀態丟出可辨識的錯誤；合法狀態可繼續操作。',
    `export function assert{{Name}}<State>(candidate: State, holds: (state: State) => boolean): void {
  if (!holds(candidate)) throw new Error('{{name}}: invariant violated')
}`,
  ),
  factory: component(
    'domain/factories',
    '模型的建立規則需要統一於一個建構入口。',
    '每個傳回物件均通過建立規則，失敗的候選物件不會交給呼叫端。',
    `export function create{{Name}}<Input, Model>(
  build: (input: Input) => Model, validate: (model: Model) => void,
) {
  return (input: Input): Model => {
    const candidate = build(input)
    validate(candidate)
    return candidate
  }
}`,
  ),
  'domain-service': component(
    'domain/services',
    '一項領域運算涉及多個模型，並具有獨立業務名稱。',
    '可使用領域資料測試結果，無須登入、路由或資料庫。',
    `export type {{Name}}<Input, Result> = (input: Input) => Result`,
  ),
  'domain-event': component(
    'domain/events',
    '模型需要記錄已成立的事實，供後續業務反應使用。',
    '快照函式隔離呼叫端的原始資料。具名事件保留建立時的事實，建立事件不觸發投遞。',
    `export type {{Name}}<Facts> = globalThis.Readonly<{ type: '{{name}}'; facts: Facts }>

export function record{{Name}}<Facts>(facts: Facts, snapshot: (facts: globalThis.NoInfer<Facts>) => globalThis.NoInfer<Facts>) {
  const captured = snapshot(facts)
  return Object.freeze({ type: '{{name}}' as const, get facts() { return snapshot(captured) } })
}`,
  ),
  'domain-policy': component(
    'domain/policies',
    '一組領域事實需要經過具名政策得出業務判斷。',
    '相同事實與同一政策得到相同決策，拒絕原因可由結果型別表達。',
    `export type {{Name}}<Facts, Decision> = (facts: globalThis.Readonly<Facts>) => Decision`,
  ),
  specification: component(
    'domain/specifications',
    '同一條業務選擇條件需要重用或組合。',
    '多項條件全部成立時才接受候選者。',
    `type Predicate<Candidate> = (candidate: Candidate) => boolean
export type { Predicate as {{Name}} }

export function all{{Name}}<Candidate>(first: Predicate<Candidate>, ...rest: Predicate<Candidate>[]): Predicate<Candidate> {
  return candidate => first(candidate) && rest.every(matches => matches(candidate))
}`,
  ),
  'repository-interface': component(
    'domain/repositories',
    '聚合需要在領域語言中表達依根識別載入及保存的能力。',
    '替代實作均能重讀同一聚合，且缺少識別時有明確結果。',
    repositoryInterfaceSource,
  ),
}
