import { component, repositoryInterfaceSource, type ComponentDefinition } from './definition.ts'

const inbound = 'adapters/in'
const outbound = 'adapters/out'
const ports = 'application/ports/out'
const composition = 'composition'

function server(
  directory: string,
  purpose: string,
  acceptance: string,
  source: string,
  implementsPort?: ComponentDefinition['implementsPort'],
): ComponentDefinition {
  return {
    ...component(directory, purpose, acceptance, source),
    extension: '.server.ts',
    implementsPort,
  }
}

function infrastructure(purpose: string, acceptance: string, source: string): ComponentDefinition {
  return { ...server('', purpose, acceptance, source), owner: 'integration' }
}

export const edgeComponents = {
  ui: {
    staticView: true,
    ...component(
      'ui',
      '由 Context 擁有領域互動，按需組合 src/shadcn 的官方元件，讓頁面傳入操作或顯示內容。',
      '傳入不同的模型，從渲染結果讀到相應內容；呈現期間沒有提交命令。',
      `export function {{Name}}<Model>({ model, children }: {
  model: Model
  children: (model: Model) => import('react').ReactNode
}) {
  return <>{children(model)}</>
}`,
    ),
    extension: '.tsx',
  },
  http: server(
    inbound,
    '對外 HTTP 契約需要解析 Request、呼叫現有用例並映射 Response 時使用。',
    '原生 Route handler 收到的 Request 經解碼後傳給用例，回傳 presenter 產生的狀態碼與本文。',
    `export function create{{Name}}<Input, Result>(
  decode: (request: Request) => Promise<Input>,
  execute: (input: Input) => Promise<Result>,
  present: (result: Result) => Response,
) {
  return async ({ request }: { request: Request }) => present(await execute(await decode(request)))
}`,
  ),
  rest: server(
    inbound,
    '對外 HTTP 契約包含資源路徑參數時，將參數與請求轉譯為現有用例輸入。',
    '資源 ID 取自路由 params；解碼失敗時用例沒有被呼叫，成功時回傳協定定義的 Response。',
    `export function create{{Name}}<Params, Input, Result>(
  decode: (params: Params, request: Request) => Promise<Input>,
  execute: (input: Input) => Promise<Result>,
  present: (result: Result) => Response,
) {
  return async ({ params, request }: { params: Params; request: Request }) =>
    present(await execute(await decode(params, request)))
}`,
  ),
  graphql: server(
    inbound,
    'GraphQL 欄位需要將參數與可信的請求 Context 轉譯成用例輸入時使用。',
    '不同請求各自傳入 resolver context；參數驗證失敗時不呼叫用例。',
    `export function create{{Name}}<Parent, Args, Context, Input, Result>(
  decode: (parent: Parent, args: Args, context: Context) => Input,
  execute: (input: Input) => Promise<Result>,
) {
  return (parent: Parent, args: Args, context: Context) => execute(decode(parent, args, context))
}`,
  ),
  line: server(
    inbound,
    'LINE 事件已驗簽、分派後，將事件 Context 轉譯給操作用例。',
    '事件 ID 與可信會話資料保留在轉譯輸入，處理失敗回到既有投遞機制。',
    `export function create{{Name}}<Context extends { eventId: string; destination: string }, Input>(
  decode: (context: Context) => Input,
  execute: (input: Input) => Promise<void>,
) {
  return (context: Context) => execute(decode(context))
}`,
  ),
  cli: server(
    inbound,
    'CLI 提供獨立的參數解析與輸出格式，沿用同一操作用例。',
    '傳入引數陣列即可執行；輸入錯誤與用例錯誤向命令入口傳遞。',
    `export function create{{Name}}<Input, Result>(
  parse: (args: readonly string[]) => Input,
  execute: (input: Input) => Promise<Result>,
  print: (result: Result) => void,
) {
  return async (args: readonly string[]) => print(await execute(parse(args)))
}`,
  ),
  controller: component(
    inbound,
    '入口需要把傳輸輸入轉譯並交給用例時使用。',
    '只把解碼通過的輸入交給一次用例呼叫，保留用例結果。',
    `export function create{{Name}}<Request, Input, Result>(
  decode: (request: Request) => Input,
  execute: (input: Input) => Promise<Result>,
) {
  return (request: Request) => execute(decode(request))
}`,
  ),
  presenter: component(
    inbound,
    '用例結果有協定或畫面專屬的表示方式時使用。',
    '對相同用例結果產生預期的輸出表示，轉譯期間不修改結果。',
    'export type {{Name}}<Result, Representation> = (result: Result) => Representation',
    { staticView: true },
  ),
  'event-consumer': server(
    inbound,
    '收到上游事件時，解碼訊息並等待用例完成後才確認。',
    '用例拒絕時不確認訊息；成功時才依收到的 delivery 確認一次。',
    `export function create{{Name}}<Delivery, Event>(
  decode: (delivery: Delivery) => Event,
  handle: (event: Event) => Promise<void>,
  acknowledge: (delivery: Delivery) => Promise<void>,
) {
  return async (delivery: Delivery) => {
    await handle(decode(delivery))
    await acknowledge(delivery)
  }
}`,
  ),
  'transport-dto': component(
    inbound,
    '傳輸格式具有自己的欄位名稱或版本時明定邊界資料型別。',
    '呼叫端以具名欄位型別編譯；輸入驗證由對應的傳輸 parser 負責。',
    'export type {{Name}}<Fields extends object> = globalThis.Readonly<Fields>',
    { staticView: true, publicDataType: true },
  ),
  'transport-mapper': component(
    inbound,
    '外部欄位與本地用例語彙不同，需要明確轉譯。',
    '測試以一筆外部資料確認本地輸入的欄位、單位與識別。',
    'export type {{Name}}<Transport, Input> = (incoming: Transport) => Input',
    { staticView: true },
  ),
  repository: component(
    ports,
    '用例需要依聚合識別讀回或保存同一來源模型時定義輸出埠。',
    '依 ID 能讀回剛保存的聚合；缺少資料可與儲存失敗區分。',
    repositoryInterfaceSource,
    { outboundPort: true },
  ),
  gateway: component(
    ports,
    '用例需要對外請求並取得具型別的結果時定義輸出埠。',
    '以符合簽章的替代實作執行用例，錯誤可傳回呼叫端。',
    'export type {{Name}}<Input, Result> = (input: Input) => globalThis.Promise<Result>',
    { outboundPort: true },
  ),
  publisher: component(
    ports,
    '用例需要將已決定的事件交付給外界時定義發布契約。',
    '發布回傳值能區分成功交付與遭拒；投遞策略由具體實作提供。',
    'export type {{Name}}<Event> = (event: Event) => globalThis.Promise<void>',
    { outboundPort: true },
  ),
  clock: component(
    ports,
    '業務行為取決於目前時刻，且需要可控制的時間來源。',
    '注入固定時刻後，同樣的用例輸入產生可重複結果。',
    'export type {{Name}} = () => globalThis.Date',
    { outboundPort: true },
  ),
  persistence: server(
    outbound,
    '儲存表示與聚合不同，需要用具體讀寫及 mapper 實作用例的 Repository 埠。',
    '保存、重讀後得到相同識別及狀態；找不到的資料保持缺失。',
    `export function create{{Name}}<Id, Row, Model>(
  load: (id: Id) => Promise<Row | undefined>,
  write: (row: Row) => Promise<void>,
  restore: (row: Row) => Model,
  serialize: (model: Model) => Row,
) {
  return {
    async find(id: Id): Promise<Model | undefined> {
      const row = await load(id)
      return row === undefined ? undefined : restore(row)
    },
    save(model: Model): Promise<void> {
      return write(serialize(model))
    },
  }
}`,
    {
      kind: 'repository',
      typeArguments: {
        Id: "Parameters<BoundPort['find']>[0]",
        Model: "Parameters<BoundPort['save']>[0]",
      },
    },
  ),
  integration: server(
    outbound,
    '本地用例使用外部能力，需要把請求與結果在兩套契約之間轉譯。',
    '具名 Integration 收到轉譯後請求，用例收到本地結果型別。',
    `export function create{{Name}}<Input, Request, Response, Result>(
  encode: (input: Input) => Request,
  send: (request: Request) => Promise<Response>,
  decode: (response: Response) => Result,
) {
  return async (input: Input) => decode(await send(encode(input)))
}`,
    {
      kind: 'gateway',
      typeArguments: {
        Input: 'Parameters<BoundPort>[0]',
        Result: 'Awaited<ReturnType<BoundPort>>',
      },
    },
  ),
  'data-mapper': component(
    outbound,
    '持久化格式與本地模型演進方式不同，需要集中還原與序列化。',
    '一次 serialize 和 restore 保留模型識別、值與版本。',
    `export interface {{Name}}<Model, Row> {
  restore(row: Row): Model
  serialize(model: Model): Row
}`,
  ),
  'api-client': infrastructure(
    '具名外部 API 需要共享傳輸及回應解碼時使用。',
    '請求、取消訊號及 HTTP 狀態保留給呼叫方的解碼器，傳輸失敗會拒絕。',
    `export function create{{Name}}(send: typeof fetch) {
  return async function request<Result>(input: Request, decode: (response: Response) => Promise<Result>) {
    return decode(await send(input))
  }
}`,
  ),
  'event-publisher': server(
    outbound,
    '將所屬 Context 的事件轉為外部訊息，透過具名傳輸服務交付。',
    '訊息保留事件的必要資訊；傳輸拒絕時發布者也回報拒絕。',
    `export function create{{Name}}<Event, Message>(
  encode: (event: Event) => Message,
  publish: (message: Message) => Promise<void>,
) {
  return (event: Event) => publish(encode(event))
}`,
    { kind: 'publisher', typeArguments: { Event: 'Parameters<BoundPort>[0]' } },
  ),
  queue: infrastructure(
    '具名佇列保存等待交付的訊息，確認交付由傳輸層提供。',
    'enqueue 成功代表訊息已交由提供者接收；遭拒時呼叫端可辨識。',
    `export function create{{Name}}<Message, Payload, Receipt>(
  serialize: (message: Message) => Payload,
  enqueue: (payload: Payload) => Promise<Receipt>,
) {
  return (message: Message) => enqueue(serialize(message))
}`,
  ),
  outbox: server(
    outbound,
    '同一筆業務提交需要可靠紀錄待送事件時，在原交易內附加 outbox 紀錄。',
    '傳入原交易與事件，寫入失敗可隨交易回滾；重送依事件識別去重。',
    `export function create{{Name}}<Transaction, Event, Row>(
  encode: (event: Event) => Row,
  insert: (transaction: Transaction, row: Row) => Promise<void>,
) {
  return (transaction: Transaction, event: Event) => insert(transaction, encode(event))
}`,
  ),
  'object-storage': infrastructure(
    '具名儲存平台以鍵持久化不透明位元組。',
    '寫入後依鍵讀回相同位元組；缺失與儲存服務故障可辨識。',
    `export function create{{Name}}<Key>(
  fetchObject: (key: Key) => Promise<Response>,
  putObject: (key: Key, bytes: Uint8Array) => Promise<Response>,
) {
  return {
    async read(key: Key) {
      const response = await fetchObject(key)
      if (response.status === 404) return undefined
      if (!response.ok) throw new Error('Object read failed: ' + response.status)
      return new Uint8Array(await response.arrayBuffer())
    },
    async write(key: Key, bytes: Uint8Array) {
      const response = await putObject(key, bytes)
      if (!response.ok) throw new Error('Object write failed: ' + response.status)
    },
  }
}`,
  ),
  logging: infrastructure(
    '具名觀測平台接收具層級的診斷訊息。',
    '紀錄一次事件時保留層級與訊息，敏感業務資料由呼叫端排除。',
    `type Level = 'info' | 'warn' | 'error'

export function create{{Name}}(write: (record: { level: Level; message: string }) => void) {
  return (level: Level, message: string) => write({ level, message })
}`,
  ),
  metrics: infrastructure(
    '具名觀測平台記錄量測數值及指標名稱。',
    '儀表接收具名指標與實際量測值。',
    `export function create{{Name}}(record: (metric: string, value: number) => void) {
  return (metric: string, value: number) => {
    if (!Number.isFinite(value)) throw new RangeError('Expected a finite metric value')
    record(metric, value)
  }
}`,
  ),
  tracing: infrastructure(
    '具名觀測平台需要追蹤一段非同步操作的範圍。',
    '成功時回傳原值，失敗時保留原錯誤，兩者都結束追蹤。',
    `export function create{{Name}}(begin: (name: string) => { end(): void; recordError(error: unknown): void }) {
  return async function trace<Result>(name: string, work: () => Promise<Result>): Promise<Result> {
    const span = begin(name)
    try {
      return await work()
    } catch (error) {
      span.recordError(error)
      throw error
    } finally {
      span.end()
    }
  }
}`,
  ),
  'composition-root': server(
    composition,
    '入口需要把外部實作接到用例，再將已組裝的用例交給 adapter。',
    '替換依賴後，透過同一入口操作可觀察到替換的實作。',
    `export function create{{Name}}<Ports, UseCase, Entry>(
  ports: Ports,
  useCase: (ports: Ports) => UseCase,
  adapter: (useCase: UseCase) => Entry,
): Entry {
  return adapter(useCase(ports))
}`,
  ),
  'dependency-injection': server(
    composition,
    '在組裝邊界將具體依賴綁定到函式，讓內層只接受它需要的型別。',
    '綁定後呼叫者只傳入業務參數，結果與直接注入相同。',
    `export function create{{Name}}<Dependencies, Args extends unknown[], Result>(
  dependencies: Dependencies,
  run: (dependencies: Dependencies, ...args: Args) => Result,
) {
  return (...args: Args) => run(dependencies, ...args)
}`,
  ),
  bootstrap: server(
    composition,
    '可執行入口需要建立應用、啟動服務並交回生命週期控制。',
    '啟動依序組裝及開啟服務，將啟動結果（例如停止函式）交給宿主。',
    `export async function create{{Name}}<Application, Running>(
  assemble: () => Application,
  start: (application: Application) => Promise<Running>,
): Promise<Running> {
  return start(assemble())
}`,
  ),
} satisfies Record<string, ComponentDefinition>
