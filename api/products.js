// Vercel sunucu fonksiyonu: GET /api/products (bkz. server/handlers.js)
import { handleProducts } from '../server/handlers.js'
import { toVercelHandler } from '../server/vercelHandler.js'

export default toVercelHandler(handleProducts)
