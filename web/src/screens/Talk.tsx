import { PageHeader } from '../components/ui'
import { ContractBoard } from './Match'

/** やりとりの一覧（下のタブ「やりとり」） */
export default function Talk() {
  return (
    <>
      <PageHeader title="やりとり" />
      <ContractBoard />
    </>
  )
}
