import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, FileText, Info, Layers3, Pencil } from 'lucide-react'
import { catalog, entitySchema, idSchema, type Row } from '@/lib/catalog'
import { choices, detail, HttpError, modelUnits, partUsage, catalogFiles, unitModels, unitParts } from '@/lib/data'
import { database, sessionUser } from '@/lib/session'
import { CatalogList } from '@/components/catalog-list'
import { MasterForm } from '@/components/master-form'
import { DeleteRecord } from '@/components/delete-record'
import { ModelLinks } from '@/components/model-links'
import { CatalogFiles } from '@/components/catalog-files'
import { UnitComposition } from '@/components/unit-composition'
import { Heading, RecordLink, Table } from '@/components/ui'

type Props = {
  params: Promise<{ entity: string; segments?: string[] }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function Page({ params, searchParams }: Props) {
  const session = await sessionUser()
  if (!session) redirect('/login')
  const { entity: raw, segments = [] } = await params
  const parsed = entitySchema.safeParse(raw)
  if (!parsed.success || segments.length > 2) notFound()
  const entity = parsed.data
  const meta = catalog[entity]
  const base = `/${entity}`
  const db = await database()
  const query = new URLSearchParams()
  for (const [key,value] of Object.entries(await searchParams)) if (typeof value === 'string') query.set(key,value)
  const [segment, view] = segments
  if (!segment) return <>
    {query.get('deleted') === '1' && <p role="status" className="success">削除しました。</p>}
    <CatalogList db={db} entity={entity} params={query} />
  </>
  if (segment === 'new' && !view) return <div className={entity}>
    <Heading entity={entity} title={meta.label + '登録・編集'} />
    <MasterForm sources={await choices(db, entity)} entity={entity} models={entity === 'units' ? await choices(db, 'models') : []} />
  </div>
  const parsedId = idSchema.safeParse(segment)
  if (!parsedId.success || (view && view !== 'edit' && !(entity === 'units' && view === 'parts'))) notFound()
  const id = parsedId.data
  let row: Row
  try { row = await detail(db, entity, id) }
  catch (error) {
    if (error instanceof HttpError && error.status === 404) notFound()
    throw error
  }
  const recordPath = `${base}/${id}`
  const parent = { href: recordPath, label: meta.label + '詳細' }
  const memberships = entity === 'units' ? await unitModels(db, id) : []
  if (view === 'edit') return <div className={entity}>
    <Heading entity={entity} title={meta.label + '登録・編集'} />
    <MasterForm sources={await choices(db, entity)} entity={entity} record={row} originalModel={memberships[0]?.model.id}
      models={entity === 'units' ? await choices(db, 'models') : []} />
  </div>

  const facts = (keys: string[]) => <dl className="facts record-facts">
    {meta.fields.filter(field => keys.includes(field.key)).map(field => <div key={field.key}>
      <dt>{field.label}</dt><dd>{row[field.key] ?? '—'}</dd>
    </div>)}
  </dl>
  const specifications = ['specifications','subcategory','unit_price','unit','lead_time_days']
  const parts = entity === 'units' ? await unitParts(db, id) : []
  if (view === 'parts') return <div className="composition composition-page">
    <Heading entity={entity} title="用品構成・編集" parent={parent} />
    <div className="panel composition-card">
      <dl className="composition-facts">
        <div><dt>ユニット名</dt><dd>{row.unit_name}</dd></div>
        <div><dt>型式・種別</dt><dd>{row.model_number}（{row.unit_type}）</dd></div>
        <div className="wide"><dt>所属機種</dt><dd>{memberships.map(({ model }) => model.model_name).join('、') || '所属なし'}</dd></div>
      </dl>
      <UnitComposition id={id} initial={parts} sources={await choices(db, 'units')} />
    </div>
  </div>
  const linked = entity === 'models' ? await Promise.all([modelUnits(db, id), choices(db, 'units')]) : null
  const usage = entity === 'parts' ? await partUsage(db, id) : []
  const files = entity !== 'units' && !session.guest ? await catalogFiles(db, entity, id) : []
  return <div className="record-detail">
    <Heading entity={entity} title={meta.label + '詳細'} actions={<>
      {entity === 'units' && <Link className="button outline" href={recordPath + '/parts'}><Layers3 size={16} />用品構成を編集</Link>}
      <Link className="button outline" href={recordPath + '/edit'}><Pencil size={16} />編集</Link>
      <DeleteRecord entity={entity} id={id} label={String(row[meta.name])} />
    </>} />
    {query.get('saved') === '1' && <p role="status" className="success">保存しました。</p>}
    <section className="panel"><h2><Info />基本情報</h2>{facts(meta.fields.map(field => field.key).filter(key => entity !== 'parts' || !specifications.includes(key)))}</section>
    {linked && <ModelLinks id={id} links={linked[0]} units={linked[1]} sources={await choices(db, 'models')} />}
    {entity === 'units' && <>
        <section className="panel"><h2><Layers3 />所属機種一覧</h2>
          <Table headers={['機種コード','機種名','使用数量']} rows={memberships.map(({ model, quantity }) => [
            model.model_code, <RecordLink entity="models" id={model.id}>{model.model_name}</RecordLink>, quantity,
          ])} empty="所属機種なし" />
        </section>

      <section className="panel"><h2><Layers3 />構成用品一覧</h2>
        <Table headers={['No.','用品コード','用品名','型番','使用数量']} rows={parts.map(({ part, quantity }, index) => [
          index + 1, part.part_code, <RecordLink entity="parts" id={part.id}>{part.part_name}</RecordLink>, part.part_number ?? '—', quantity,
        ])} empty="構成用品がありません。" />
      </section>
    </>}
    {entity === 'parts' && <div className="detail-grid">
      <section className="panel"><h2><Layers3 />使用先ユニット一覧</h2>
        <Table headers={['機種コード','機種名','ユニット名','使用数量']} rows={usage.map(({ model, unitId, unitName, quantity }) => [
          model?.model_code ?? '—',
          model ? <RecordLink entity="models" id={model.id}>{model.model_name}</RecordLink> : '所属機種なし',
          <RecordLink entity="units" id={unitId}>{unitName}</RecordLink>,
          quantity,
        ])} empty="使用先なし" />
      </section>
      <section className="panel"><h2><FileText />詳細情報</h2>{facts(specifications)}</section>
    </div>}
    {entity !== 'units' && !session.guest && <CatalogFiles entity={entity} recordId={id} files={files} />}
    <div className="bottom"><Link className="button" href={base}><ArrowLeft size={16} />一覧に戻る</Link></div>
  </div>
}
