import NextAuth, { type NextAuthOptions } from "next-auth"
import GoogleProvider from "next-auth/providers/google"
import { getCommitteeMembers } from "./committee-members"

export const authOptions: NextAuthOptions = {
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_OAUTH_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET!,
        }),
    ],
    callbacks: {
        async jwt({ token, user, account }) {
            if (account && user) {
                token.accessToken = account.access_token
                token.email = user.email
                token.name = user.name
            }
            return token
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.email = token.email as string
                session.user.name = token.name as string
            }
            return session
        },
        // Only people listed in Committee_Members may sign in.
        async signIn({ user }) {
            const members = await getCommitteeMembers()
            // getCommitteeMembers() returns [] when the sheet read fails.
            if (members.length === 0) return '/?error=MembershipUnavailable'
            const email = user.email?.toLowerCase().trim()
            const isMember = Boolean(email) && members.some(m => m.email.toLowerCase().trim() === email)
            return isMember ? true : '/?error=NotCommitteeMember'
        },
    },
    pages: {
        signIn: '/',  // Redirect to home page for sign-in
    },
    session: {
        strategy: "jwt",
    },
}

export default NextAuth(authOptions)
