import Link from 'next/link'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Plus, Search } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { catalog, dateLabel, labelFor, unitTypes, type Entity } from '@/lib/catalog'
import { choices, HttpError, list } from '@/lib/data'
import { Heading, Table } from './ui'
import { PageSize } from './page-size'

export async function CatalogList({ db, entity, params, readOnly }: { db: SupabaseClient; entity: Entity; params: URLSearchParams; readOnly: boolean }) {
  const meta = catalog[entity]
  const path = `/${entity}`
  const models = entity === 'units' ? await choices(db, 'models') : []
  const filters = entity === 'units' ? ['unit_name', 'model_number', 'model_id', 'unit_type'] : meta.filters
  const dateName = entity === 'models' ? '登録日' : '更新日'
  const searchParams = new URLSearchParams(params)
  if (!searchParams.has('limit')) searchParams.set('limit', '5')
  let search
  let error = ''
  try { search = await list(db, entity, searchParams) }
  catch (cause) {
    if (!(cause instanceof HttpError) || cause.status !== 422) throw cause
    error = cause.message
  }
  const limit = search?.limit ?? 5
  const pages = Math.max(1, Math.ceil((search?.total ?? 0) / limit))
  const page = search?.page ?? 1
  const firstVisible = Math.max(1, Math.min(page - 1, pages - 2))
  function pageLink(value: number) {
    const query = new URLSearchParams(params)
    query.set('page', String(value))
    query.set('limit', String(limit))
    return `${path}?${query}`
  }
  function pagination(label: string, Icon: typeof ChevronLeft, target: number, disabled: boolean) {
    return disabled
      ? <span className="button" aria-disabled="true" aria-label={label}><Icon size={15} /></span>
      : <Link className="button" aria-label={label} href={pageLink(target)}><Icon size={15} /></Link>
  }
  const labels = meta.columns.map(key => key === 'id' ? 'ID' : key === 'lead_time_days' ? 'LT' : labelFor(entity, key))
  return <div className="record-list">
    <Heading entity={entity} title={meta.label + '一覧'} actions={!readOnly && <Link className="button primary" href={path + '/new'}><Plus size={17} />新規登録</Link>} />
    <form method="get" action={path} className="filters" key={params.toString()} aria-label="検索条件">
      {filters.map(key => {
        const label = key === 'model_id' ? '所属機種' : labelFor(entity, key)
        const options = key === 'model_id' ? models.map(item => ({ value: item.id, label: item.label }))
          : key === 'unit_type' ? unitTypes.map(item => ({ value: item, label: item })) : null
        return <label key={key}><span>{label}</span>
          {options ? <select name={key} defaultValue={params.get(key) ?? ''}><option value="">すべて</option>
            {options.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
            : <input name={key} placeholder={label + 'を入力'} defaultValue={params.get(key) ?? ''} maxLength={120} />}
        </label>
      })}
      <div className="date-filter"><span>{dateName}</span><div>
        <input aria-label={dateName + '開始'} type="date" name="from" defaultValue={params.get('from') ?? ''} />
        <span aria-hidden="true">〜</span>
        <input aria-label={dateName + '終了'} type="date" name="to" defaultValue={params.get('to') ?? ''} />
      </div></div>
      <div className="actions filter-actions"><Link className="button" href={path}>条件をクリア</Link><button className="primary"><Search size={16} />検索</button></div>
      <input type="hidden" name="limit" value={limit} />
    </form>
    <div className="table-bar">
      <p>検索結果：{search ? search.total + '件' : '—'}</p>
      <form method="get" action={path} key={limit}>
        {[...params.entries()].filter(([key]) => key !== 'limit' && key !== 'page').map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
        <label>表示件数：<PageSize value={limit} /></label>
        <noscript><button>適用</button></noscript>
      </form>
    </div>
    {error ? <p role="alert" className="error">{error}</p> : <Table
      headers={[...labels, '操作', dateName]}
      rows={(search?.rows ?? []).map(row => [
        ...meta.columns.map(key => key === 'lead_time_days' && row[key] != null ? row[key] + '日' : row[key] ?? '—'),
        <Link className="button outline table-detail" href={`${path}/${row.id}`}>詳細<ChevronRight size={13} /></Link>,
        dateLabel(row[meta.date]),
      ])} empty="検索結果がありません。"
    />}
    {search && <nav className="pagination" aria-label="ページ切り替え">
      {pagination('最初のページ', ChevronsLeft, 1, page === 1)}
      {pagination('前のページ', ChevronLeft, Math.min(pages, page - 1), page === 1)}
      {Array.from({ length: Math.min(3, pages) }, (_, index) => firstVisible + index).map(value =>
        <Link className={`button ${value === page ? 'primary' : ''}`} key={value} href={pageLink(value)} aria-current={value === page ? 'page' : undefined}>{value}</Link>)}
      {pagination('次のページ', ChevronRight, page + 1, page >= pages)}
      {pagination('最後のページ', ChevronsRight, pages, page >= pages)}
    </nav>}
  </div>
}
