import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { buildDesktopAuthUrl } from '@/lib/auth'
import { AlertCircle, ExternalLink, MonitorCheck } from 'lucide-react'

/**
 * 桌面端登录中转页
 * 后端 OAuth 登录成功后（?type=desktop）会 redirect 到本页，
 * 本页通过 eb2mm://auth?token=xxx deep link 唤醒 Tauri 桌面端
 */
export function DesktopAuthPage() {
  const { t } = useTranslation()
  const token = useMemo(
    () => new URLSearchParams(window.location.search).get('token'),
    []
  )

  const openDesktopApp = () => {
    if (!token) return
    window.location.href = buildDesktopAuthUrl(token)
  }

  useEffect(() => {
    // 进入页面自动尝试唤醒桌面端
    openDesktopApp()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md p-8 gap-6 items-center text-center">
        <div className="flex items-center gap-2.5">
          <img src="/icon.png" alt="eBook To Mindmap" className="h-7 w-7" />
          <span className="font-semibold text-base tracking-tight">
            eBook To Mindmap
          </span>
        </div>

        {token ? (
          <>
            <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
              <MonitorCheck className="h-7 w-7 text-primary" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-semibold text-foreground">
                {t('desktopAuth.title', 'Login successful')}
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t(
                  'desktopAuth.description',
                  'We are opening the desktop app for you. If nothing happens, click the button below.'
                )}
              </p>
            </div>
            <Button onClick={openDesktopApp} size="lg" className="w-full">
              <ExternalLink className="h-4 w-4" />
              {t('desktopAuth.openApp', 'Open Desktop App')}
            </Button>
          </>
        ) : (
          <>
            <div className="h-14 w-14 rounded-full bg-destructive/10 flex items-center justify-center">
              <AlertCircle className="h-7 w-7 text-destructive" />
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t(
                'desktopAuth.missingToken',
                'Login token is missing. Please try logging in from the desktop app again.'
              )}
            </p>
          </>
        )}
      </Card>
    </div>
  )
}
