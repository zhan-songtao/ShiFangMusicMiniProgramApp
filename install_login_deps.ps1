# 安装login云函数依赖的简单脚本
$loginFunctionPath = "c:\Users\zhanst\WeChatProjects\miniprogram-3\miniprogram\cloudfunctions\login"
Write-Host "准备安装login云函数的依赖..."
Write-Host "路径: $loginFunctionPath"

# 切换到login云函数目录
Set-Location -Path $loginFunctionPath

# 安装依赖
Write-Host "开始安装依赖..."
npm install

# 检查安装结果
if ($LASTEXITCODE -eq 0) {
    Write-Host "依赖安装成功！"
    Write-Host "请使用微信开发者工具手动部署login云函数："
    Write-Host "1. 打开微信开发者工具"
    Write-Host "2. 右键点击login云函数文件夹"
    Write-Host "3. 选择'上传并部署：云端安装依赖'"
    Write-Host "4. 确保选择了正确的云环境: cloud1-4grgz1o6159d7f7f"
} else {
    Write-Host "依赖安装失败，请检查错误信息。"
}

# 返回原始目录
Set-Location -Path "c:\Users\zhanst\WeChatProjects\miniprogram-3"