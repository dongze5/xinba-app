import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import enquirer from 'enquirer'
import pc from 'picocolors'

const manifestPath = path.resolve(process.cwd(), 'manifest.config.ts')

const dryRun = process.argv.includes('--dry-run')


function bumpVersionName(version, type) {
  if (type === 'none') return version

  const parts = version.split('.')
  let major = Number.parseInt(parts[0] || '0', 10)
  let minor = Number.parseInt(parts[1] || '0', 10)
  let patch = Number.parseInt(parts[2] || '0', 10)

  switch (type) {
    case 'major':
      major += 1; minor = 0; patch = 0;
      break;
    case 'minor':
      minor += 1; patch = 0;
      break;
    case 'patch':
      patch += 1;
      break;
  }
  return `${major}.${minor}.${patch}`
}

async function run() {
  const source = fs.readFileSync(manifestPath, 'utf8')


  const versionCodeRegex = /((?:['"])?versionCode(?:['"])?\s*:\s*)(['"])(\d+)\2/
  const versionNameRegex = /((?:['"])?versionName(?:['"])?\s*:\s*)(['"])([\d\.]+)\2/

  const codeMatch = source.match(versionCodeRegex)
  const nameMatch = source.match(versionNameRegex)

  if (!codeMatch || !nameMatch) {
    console.error(pc.red('✖ [bump-version] 未在 manifest.config.ts 中找到合法的 versionCode 或 versionName'))
    process.exit(1)
  }

  const currentVersionCode = Number.parseInt(codeMatch[3], 10)
  const currentVersionName = nameMatch[3]
  const nextVersionCode = String(currentVersionCode + 1)


  const typeArgMatch = process.argv.find(arg => arg.startsWith('--type='))
  let bumpType = typeArgMatch ? typeArgMatch.split('=')[1] : null


  const isInteractive = process.stdout.isTTY && !process.env.CI

  if (!bumpType) {
    if (!isInteractive) {
      console.log(pc.yellow('⚠ [bump-version] 非交互环境且未指定参数，默认不修改 versionName'))
      bumpType = 'none'
    } else {

      console.log('')
      console.log(pc.cyan('📦 准备发布新版本'))
      console.log(`${pc.gray('当前版本:')} ${pc.bold(currentVersionName)} ${pc.gray(`(v${currentVersionCode})`)}`)
      console.log('')

      const response = await enquirer.prompt({
        type: 'select',
        name: 'selectedType',
        message: '请选择如何升级版本名称 (versionName)？',
        pointer: pc.cyan('❯'),
        choices: [
          {
            message: `${pc.bold('修复')} (Patch)  ${pc.gray(currentVersionName)} → ${pc.green(bumpVersionName(currentVersionName, 'patch'))}`,
            name: 'patch',
            hint: pc.gray('修复Bug、极小的代码安全变动')
          },
          {
            message: `${pc.bold('特性')} (Minor)  ${pc.gray(currentVersionName)} → ${pc.cyan(bumpVersionName(currentVersionName, 'minor'))}`,
            name: 'minor',
            hint: pc.gray('新增功能、向下兼容的API更新')
          },
          {
            message: `${pc.bold('重大')} (Major)  ${pc.gray(currentVersionName)} → ${pc.magenta(bumpVersionName(currentVersionName, 'major'))}`,
            name: 'major',
            hint: pc.gray('重大重构、不兼容的API修改')
          },
          {
            message: `${pc.bold('仅Code')} (None)  ${pc.gray('保持 ' + currentVersionName)}`,
            name: 'none',
            hint: pc.gray('保持名称不变，仅升级构建号(versionCode)')
          },
          {
            message: `${pc.bold('取消')} (Cancel) ${pc.gray('完全不升级版本')}`,
            name: 'cancel',
            hint: pc.gray('跳过版本修改，直接进入后续打包流程')
          },
        ],

        onCancel: () => {
          console.log(pc.red('✖ 取消操作并退出编译'))
          process.exit(1)
        }
      })
      bumpType = response.selectedType


      if (bumpType === 'cancel') {
        console.log('')
        console.log(pc.green('✔ 已跳过版本升级操作'))
        console.log('')
        process.exit(0)
      }
    }
  }


  const nextVersionName = bumpVersionName(currentVersionName, bumpType)

  let updated = source.replace(versionCodeRegex, `${codeMatch[1]}${codeMatch[2]}${nextVersionCode}${codeMatch[2]}`)
  updated = updated.replace(versionNameRegex, `${nameMatch[1]}${nameMatch[2]}${nextVersionName}${nameMatch[2]}`)


  if (!dryRun) {
    fs.writeFileSync(manifestPath, updated, 'utf8')
  }


  console.log('')
  console.log(pc.green(`✔ ${dryRun ? '(模拟运行) ' : ''}版本更新成功！`))

  if (bumpType !== 'none') {
    console.log(`  ${pc.gray('versionName:')} ${pc.strikethrough(pc.gray(currentVersionName))} → ${pc.bold(pc.green(nextVersionName))}`)
  } else {
    console.log(`  ${pc.gray('versionName:')} ${pc.dim(currentVersionName)} (未更改)`)
  }

  console.log(`  ${pc.gray('versionCode:')} ${pc.strikethrough(pc.gray(currentVersionCode))} → ${pc.bold(pc.green(nextVersionCode))}`)
  console.log('')
}

run().catch(err => {
  console.error(pc.red('✖ [bump-version] 发生错误:'), err)
  process.exit(1)
})
