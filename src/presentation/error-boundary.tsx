import { Component, type ReactNode } from 'react'
import { Button } from '../components/ui/button'
import { ErrorBanner } from '../components/ui/error-banner'
import { strings } from '../strings'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center px-page-margin">
          <div className="flex w-full max-w-md flex-col gap-gutter-md">
            <ErrorBanner
              title={strings['errorBanner.title']}
              description={strings['errorBanner.description']}
            />
            <Button onClick={() => window.location.reload()}>{strings['common.retry']}</Button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
