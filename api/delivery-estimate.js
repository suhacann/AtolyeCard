// Vercel sunucu fonksiyonu: GET /api/delivery-estimate (bkz. server/handlers.js)
import { handleDeliveryEstimate } from '../server/handlers.js'
import { toVercelHandler } from '../server/vercelHandler.js'

export default toVercelHandler(handleDeliveryEstimate)
