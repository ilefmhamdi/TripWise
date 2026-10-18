import { z } from 'zod'

const email = z.string().trim().min(1, 'Adresse e-mail requise').email('Adresse e-mail invalide')

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Mot de passe requis'),
})

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Nom trop court').max(80, 'Nom trop long'),
    email,
    password: z
      .string()
      .min(10, '10 caractères minimum')
      .regex(/[a-z]/, 'Ajoutez une minuscule')
      .regex(/[A-Z]/, 'Ajoutez une majuscule')
      .regex(/\d/, 'Ajoutez un chiffre'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'Les mots de passe ne correspondent pas',
  })

export type LoginForm = z.infer<typeof loginSchema>
export type RegisterForm = z.infer<typeof registerSchema>