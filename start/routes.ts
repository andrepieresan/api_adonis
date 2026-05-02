import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'

const AuthController = () => import('#controllers/auth_controller')
const StoresController = () => import('#controllers/stores_controller')
const ProductsController = () => import('#controllers/products_controller')

router.get('/', async () => {
  return { message: 'Bem-vindo à API DA GALERA!' }
})

router.get('/check', async () => {
  return { status: 'online' }
})

router.post('/user/store', [AuthController, 'store'])
router.post('/login', [AuthController, 'login'])
router.post('/forgot-password', [AuthController, 'forgotPassword'])
router.post('/reset-password', [AuthController, 'resetPassword'])

router.get('/user/me', [AuthController, 'me']).use(middleware.auth())
router
  .get('/users', [AuthController, 'index'])
  .use([middleware.auth(), middleware.role(['gestor', 'master'])])

router.get('/stores', [StoresController, 'index']).use(middleware.auth())
router.get('/stores/:storeId', [StoresController, 'show']).use(middleware.auth())
router
  .post('/stores', [StoresController, 'store'])
  .use([middleware.auth(), middleware.role(['gestor', 'master'])])
router
  .patch('/stores/:storeId', [StoresController, 'update'])
  .use([middleware.auth(), middleware.role(['gestor', 'master'])])
router
  .post('/stores/:storeId/sellers', [StoresController, 'addSeller'])
  .use([middleware.auth(), middleware.role(['gestor', 'master'])])
router
  .delete('/stores/:storeId/sellers/:sellerId', [StoresController, 'removeSeller'])
  .use([middleware.auth(), middleware.role(['gestor', 'master'])])

router.get('/products', [ProductsController, 'index']).use(middleware.auth())
router.get('/products/:productId', [ProductsController, 'show']).use(middleware.auth())
router
  .patch('/products/:productId', [ProductsController, 'update'])
  .use([middleware.auth(), middleware.role(['gestor', 'master'])])
router
  .delete('/products/:productId', [ProductsController, 'destroy'])
  .use([middleware.auth(), middleware.role(['gestor', 'master'])])
router.get('/stores/:storeId/products', [ProductsController, 'storeProducts']).use(middleware.auth())
router
  .post('/stores/:storeId/products', [ProductsController, 'createForStore'])
  .use([middleware.auth(), middleware.role(['gestor', 'master'])])
