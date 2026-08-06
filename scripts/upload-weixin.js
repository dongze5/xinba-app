

import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import ci from 'miniprogram-ci'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')


function getPackageVersion() {
  try {
    const pkgPath = path.resolve(ROOT_DIR, 'package.json')
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
    return pkg.version || '1.0.0'
  }
  catch {
    return '1.0.0'
  }
}


function getGitCommitMessage() {
  try {

    const message = execSync('git log -1 --pretty="%an: %s"', {
      cwd: ROOT_DIR,
      encoding: 'utf-8',
    }).trim()
    return message || null
  }
  catch {
    return null
  }
}


function getDefaultDesc() {

  const gitMessage = getGitCommitMessage()
  if (gitMessage) {
    return gitMessage
  }

  return `上传于 ${new Date().toLocaleString('zh-CN')}`
}


function parseArgs() {
  const args = process.argv.slice(2)
  const params = {
    version: null,
    desc: null,
    robot: 1,
  }

  args.forEach((arg) => {
    if (arg.startsWith('--version=')) {
      params.version = arg.split('=')[1]
    }
    else if (arg.startsWith('--desc=')) {
      params.desc = arg.split('=')[1]
    }
    else if (arg.startsWith('--robot=')) {
      params.robot = Number.parseInt(arg.split('=')[1], 10)
    }
  })


  if (!params.version) {
    params.version = getPackageVersion()
  }


  if (!params.desc) {
    params.desc = getDefaultDesc()
  }

  return params
}


function loadEnvFile(mode = 'production') {
  const envPath = path.resolve(ROOT_DIR, 'env', `.env.${mode}`)
  const defaultEnvPath = path.resolve(ROOT_DIR, 'env', '.env')

  const envContent = {}


  if (fs.existsSync(defaultEnvPath)) {
    const content = fs.readFileSync(defaultEnvPath, 'utf-8')
    content.split('\n').forEach((line) => {
      const trimmed = line.trim()
      if (trimmed && !trimmed.startsWith('#')) {
        const [key, ...valueParts] = trimmed.split('=')
        if (key) {
          envContent[key.trim()] = valueParts.join('=').trim().replace(/^['"]|['"]$/g, '')
        }
      }
    })
  }


  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf-8')
    content.split('\n').forEach((line) => {
      const trimmed = line.trim()
      if (trimmed && !trimmed.startsWith('#')) {
        const [key, ...valueParts] = trimmed.split('=')
        if (key) {
          envContent[key.trim()] = valueParts.join('=').trim().replace(/^['"]|['"]$/g, '')
        }
      }
    })
  }

  return envContent
}


function getPrivateKeyPath(appid) {

  const keyPatterns = [
    `private.${appid}.key`,
    'private.key',
  ]

  for (const pattern of keyPatterns) {
    const keyPath = path.resolve(ROOT_DIR, pattern)
    if (fs.existsSync(keyPath)) {
      return keyPath
    }
  }

  throw new Error(`未找到私钥文件，请确保项目根目录存在 private.${appid}.key 文件`)
}


async function main() {
  console.log('\n🚀 开始微信小程序上传流程...\n')

  const params = parseArgs()
  const env = loadEnvFile('production')
  const appid = env.VITE_WX_APPID

  if (!appid) {
    throw new Error('未找到 VITE_WX_APPID 环境变量，请检查 env/.env 文件')
  }

  console.log(`📱 AppID: ${appid}`)
  console.log(`📌 版本号: ${params.version}`)
  console.log(`📝 版本描述: ${params.desc}`)
  console.log(`🤖 机器人编号: ${params.robot}`)


  const privateKeyPath = getPrivateKeyPath(appid)
  console.log(`🔑 私钥路径: ${privateKeyPath}`)


  console.log('\n📦 正在构建小程序...（跳过自动打开开发者工具）\n')
  try {
    execSync('pnpm build:mp:prod', {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      env: {
        ...process.env,
        SKIP_OPEN_DEVTOOLS: 'true',
      },
    })
  }
  catch (error) {
    console.error('❌ 构建失败:', error.message)
    process.exit(1)
  }


  const projectPath = path.resolve(ROOT_DIR, 'dist', 'build', 'mp-weixin')

  if (!fs.existsSync(projectPath)) {
    throw new Error(`构建产物不存在: ${projectPath}`)
  }

  console.log(`📂 项目路径: ${projectPath}`)
  console.log('\n⬆️ 正在上传到微信服务器...\n')


  const project = new ci.Project({
    appid,
    type: 'miniProgram',
    projectPath,
    privateKeyPath,
    ignores: ['node_modules/**/*'],
  })

  try {

    const uploadResult = await ci.upload({
      project,
      version: params.version,
      desc: params.desc,
      robot: params.robot,
      setting: {
        es6: true,
        es7: true,
        minify: true,
        autoPrefixWXSS: true,
        minifyWXML: true,
        minifyWXSS: true,
        minifyJS: true,
      },
      onProgressUpdate: (task) => {
        if (task._status === 'done') {
          console.log(`  ✅ ${task._msg}`)
        }
      },
    })

    console.log('\n✅ 上传成功!')
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log(`  📌 版本号: ${params.version}`)
    console.log(`  📝 描述: ${params.desc}`)
    console.log(`  🤖 机器人: ${params.robot}`)
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log('\n📋 下一步操作:')
    console.log('  1. 登录微信公众平台: https://mp.weixin.qq.com')
    console.log('  2. 进入 "管理 -> 版本管理"')
    console.log('  3. 在 "开发版本" 中找到刚上传的版本')
    console.log('  4. 点击 "选为体验版" 按钮\n')

    return uploadResult
  }
  catch (error) {
    console.error('\n❌ 上传失败:', error.message)
    if (error.message.includes('privateKeyPath')) {
      console.log('\n💡 提示: 请确保已在微信公众平台配置代码上传密钥')
      console.log('   1. 登录微信公众平台')
      console.log('   2. 进入 "开发 -> 开发设置"')
      console.log('   3. 在 "小程序代码上传" 区域生成并下载密钥')
      console.log('   4. 在 "小程序代码上传" 区域配置上传IP白名单')
    }
    process.exit(1)
  }
}

main().catch((error) => {
  console.error('❌ 执行出错:', error)
  process.exit(1)
})
