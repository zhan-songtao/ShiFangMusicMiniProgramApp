# 云函数部署脚本 - PowerShell版本
# 用于Windows环境部署微信小程序云函数

# 配置参数
$envId = "cloud1-4grgz1o6159d7f7f"  # 云环境ID
$projectPath = "c:\Users\zhanst\WeChatProjects\miniprogram-3"  # 项目路径
$cloudFunctionsDir = "miniprogram\cloudfunctions"  # 云函数目录

Write-Host "开始部署云函数到环境: $envId"
Write-Host "项目路径: $projectPath"
Write-Host "----------------------------------------"

# 获取云函数列表
try {
    $functions = Get-ChildItem -Path "$projectPath\$cloudFunctionsDir" -Directory -ErrorAction Stop
    
    if ($functions.Count -eq 0) {
        Write-Host "错误: 未找到云函数目录或云函数"
        exit 1
    }
    
    Write-Host "发现的云函数数量: $($functions.Count)"
    
    # 记录原始目录
    $originalDir = Get-Location
    
    # 部署每个云函数
    foreach ($func in $functions) {
        $functionName = $func.Name
        Write-Host "\n开始处理云函数: $functionName"
        
        try {
            # 首先安装每个云函数的依赖
            $functionPath = "$projectPath\$cloudFunctionsDir\$functionName"
            Write-Host "安装云函数 $functionName 的依赖..."
            Set-Location -Path $functionPath
            npm install
            
            Write-Host "依赖安装完成，准备部署云函数: $functionName"
            Write-Host "部署路径: $functionPath"
            
        } catch {
            Write-Host "错误: 处理云函数 $functionName 失败: $_"
        }
    }
    
    # 恢复原始目录
    Set-Location -Path $originalDir
    
    Write-Host "\n----------------------------------------"
    Write-Host "云函数依赖安装流程已完成"
    Write-Host "请使用微信开发者工具手动部署云函数："
    Write-Host "1. 打开微信开发者工具并登录"
    Write-Host "2. 导入小程序项目"
    Write-Host "3. 右键点击云函数文件夹"
    Write-Host "4. 选择'上传并部署：云端安装依赖'"
    Write-Host "5. 确保选择了正确的云环境: $envId"
    Write-Host "\n注意：如果部署失败，请确保："
    Write-Host "1. 微信开发者工具已安装并已登录"
    Write-Host "2. 已开启微信开发者工具的服务端口（设置 -> 安全设置 -> 开启服务端口）"
    Write-Host "3. 云环境ID正确且已开通云开发功能"
    
} catch {
    Write-Host "错误: 获取云函数列表失败: $_"
}