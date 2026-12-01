import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import { useRegister } from '../hooks'
import { registerSchema, type RegisterInput } from '../schemas'

export default function RegisterPage() {
  const navigate = useNavigate()
  const registerUser = useRegister()
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema), defaultValues: { role: 'BUYER' } })

  const onSubmit = handleSubmit(async ({ confirmPassword: _c, ...body }) => {
    await registerUser.mutateAsync(body)
    toast.success(
      body.role === 'ARTISAN'
        ? 'Đăng ký thành công. Tài khoản nghệ nhân sẽ hoạt động sau khi ban quản lý duyệt.'
        : 'Đăng ký thành công, mời bạn đăng nhập.',
    )
    navigate('/login')
  })

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-2xl">Tạo tài khoản</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="grid gap-4" noValidate>
            <fieldset className="grid grid-cols-2 gap-2">
              <legend className="mb-1.5 text-sm font-medium">Bạn là</legend>
              {(
                [
                  ['BUYER', 'Khách hàng'],
                  ['ARTISAN', 'Nghệ nhân / hộ làm tranh'],
                ] as const
              ).map(([value, label]) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm has-checked:border-primary has-checked:bg-primary/5"
                >
                  <input type="radio" value={value} {...register('role')} className="accent-primary" />
                  {label}
                </label>
              ))}
            </fieldset>
            {watch('role') === 'ARTISAN' && (
              <p className="text-sm text-muted-foreground">
                Ban quản lý sẽ xác minh bạn là hộ trong làng trước khi kích hoạt xưởng.
              </p>
            )}
            <FormField id="fullName" label="Họ và tên" error={errors.fullName?.message}>
              <Input id="fullName" autoComplete="name" {...register('fullName')} />
            </FormField>
            <FormField id="email" label="Email" error={errors.email?.message}>
              <Input id="email" type="email" autoComplete="email" {...register('email')} />
            </FormField>
            <FormField id="password" label="Mật khẩu" error={errors.password?.message}>
              <Input id="password" type="password" autoComplete="new-password" {...register('password')} />
            </FormField>
            <FormField id="confirmPassword" label="Nhập lại mật khẩu" error={errors.confirmPassword?.message}>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                {...register('confirmPassword')}
              />
            </FormField>
            {registerUser.isError && (
              <p className="text-sm text-destructive">{getErrorMessage(registerUser.error)}</p>
            )}
            <Button type="submit" disabled={registerUser.isPending}>
              Đăng ký
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Đã có tài khoản?{' '}
              <Link to="/login" className="text-primary hover:underline">
                Đăng nhập
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
