// Vercel sunucu fonksiyonu: POST /api/assistant (bkz. server/handlers.js)
import { handleAssistant } from '../server/handlers.js'
import { toVercelHandler } from '../server/vercelHandler.js'

export default toVercelHandler(handleAssistant)
