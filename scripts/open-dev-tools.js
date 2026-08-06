import { exec } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'


function _openDevTools(env = 'dev', options = {}) {
  const { wechatDevtoolsCliPath } = options
  const platform = process.platform
  const { UNI_PLATFORM } = process.env

  const uniPlatformText = UNI_PLATFORM === 'mp-weixin' ? '微信小程序' : UNI_PLATFORM === 'mp-alipay' ? '支付宝小程序' : UNI_PLATFORM === 'mp-lark' ? '抖音小程序' : '小程序'


  const outputDir = env === 'build' ? `dist/build/${UNI_PLATFORM}` : `dist/dev/${UNI_PLATFORM}`
  const projectPath = path.resolve(process.cwd(), outputDir)


  if (!fs.existsSync(projectPath)) {
    console.log(`❌ ${uniPlatformText}构建目录不存在:`, projectPath)
    return
  }

  console.log(`🚀 正在打开${uniPlatformText}开发者工具...`)


  let command = ''

  if (platform === 'darwin') {

    if (UNI_PLATFORM === 'mp-weixin') {
      const cliPath = wechatDevtoolsCliPath || '/Applications/wechatwebdevtools.app/Contents/MacOS/cli'
      command = `"${cliPath}" -o "${projectPath}"`
    }
    else if (UNI_PLATFORM === 'mp-alipay') {
      command = `/Applications/小程序开发者工具.app/Contents/MacOS/小程序开发者工具 --p "${projectPath}"`
    }
    else if (UNI_PLATFORM === 'mp-lark') {
      command = `/Applications/抖音开发者工具.app/Contents/MacOS/抖音开发者工具 --p "${projectPath}"`
    }
  }
  else if (platform === 'win32' || platform === 'win64') {

    if (UNI_PLATFORM === 'mp-weixin') {
      const cliPath = wechatDevtoolsCliPath || 'C:\\Program Files (x86)\\Tencent\\微信web开发者工具\\cli.bat'
      command = `"${cliPath}" -o "${projectPath}"`
    }
  }
  else {

    console.log('❌ 当前系统不支持自动打开微信开发者工具')
    return
  }

  exec(command, (error, stdout, stderr) => {
    if (error) {
      console.log(`❌ 打开${uniPlatformText}开发者工具失败:`, error.message)
      if (UNI_PLATFORM === 'mp-weixin') {
        console.log('💡 当前使用的微信开发者工具 CLI 命令:', command)
        console.log('💡 如果安装位置不同，可以在 env/.env 配置 WECHAT_DEVTOOLS_CLI_PATH 为本机实际 CLI 路径')
      }
      console.log(`💡 请确保${uniPlatformText}开发者工具服务端口已启用`)
      console.log(`💡 可以手动打开${uniPlatformText}开发者工具并导入项目:`, projectPath)
      return
    }

    if (stderr) {
      console.log('⚠️ 警告:', stderr)
    }

    console.log(`✅ ${uniPlatformText}开发者工具已打开`)

    if (stdout) {
      console.log(stdout)
    }
  })
}


export default function openDevTools(options = {}) {
  const { mode = 'development', wechatDevtoolsCliPath } = options

  const env = mode === 'production' ? 'build' : 'dev'


  let isFirstBuild = true

  return {
    name: 'uni-devtools',
    writeBundle() {
      if (isFirstBuild && process.env.UNI_PLATFORM?.includes('mp')) {
        isFirstBuild = false
        _openDevTools(env, { wechatDevtoolsCliPath })
      }
    },
  }
}
