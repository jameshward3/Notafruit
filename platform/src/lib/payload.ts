import config from '@payload-config'
import { getPayload } from 'payload'
export const getClient = () => getPayload({ config })

/** The signed-in staff user for this request, else null (residents never have accounts). */
export async function staffUser(h: Headers) {
  const { user } = await (await getClient()).auth({ headers: h })
  return user && (user as any).collection === 'users' ? user : null
}
