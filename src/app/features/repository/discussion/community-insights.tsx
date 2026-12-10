const metrics = [
  {
    title: 'Contribution activity',
    description: '依日期查看儲存庫的社群參與活動。',
    status: '尚未提供貢獻活動統計。',
  },
  {
    title: 'Discussions page views',
    description: '依登入與匿名訪客查看討論頁瀏覽量。',
    status: '目前尚未收集討論頁瀏覽量。',
  },
  {
    title: 'Discussions daily contributors',
    description: '查看每天參與討論的不重複帳戶數。',
    status: '尚未提供每日貢獻者統計。',
  },
  {
    title: 'Discussions new contributors',
    description: '查看期間內首次參與討論的帳戶數。',
    status: '尚未提供首次貢獻者統計。',
  },
]

export function CommunityInsights() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {metrics.map(({ title, description, status }) => (
        <article key={title} className="grid min-w-0 gap-4 rounded-lg border p-4">
          <header className="grid gap-1">
            <h3 className="font-semibold">{title}</h3>
            <p className="text-muted-foreground text-sm">{description}</p>
          </header>
          <div className="bg-muted/40 grid min-h-36 place-items-center rounded-md p-4 text-center">
            <p className="text-muted-foreground text-sm">{status}</p>
          </div>
        </article>
      ))}
    </div>
  )
}
