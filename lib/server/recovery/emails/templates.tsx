import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Tailwind,
  Text,
} from "@react-email/components";
import { render } from "@react-email/render";
import type { ReactNode } from "react";

function EmailLayout({
  preview,
  title,
  children,
}: {
  preview: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Tailwind>
        <Body className="m-0 bg-black px-[16px] py-[32px] font-sans text-[#f5f5f7]">
          <Container className="mx-auto max-w-[480px] rounded-[16px] border border-solid border-[#303032] bg-[#101010] p-[32px]">
            <Text className="m-0 mb-[32px] text-[20px] font-bold text-[#f5f5f7]">Linkeh</Text>
            <Heading className="m-0 mb-[16px] text-[24px] leading-[32px] font-bold text-[#f5f5f7]">
              {title}
            </Heading>
            {children}
            <Text className="mb-0 mt-[32px] text-[13px] leading-[20px] text-[#a1a1a6]">
              If you didn’t request this, you can ignore this email.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export async function renderVerificationEmail(code: string) {
  return render(
    <EmailLayout preview="Your Linkeh verification code" title="Confirm your recovery email">
      <Text className="text-[16px] leading-[24px] text-[#f5f5f7]">
        Enter this code in Linkeh within 15 minutes:
      </Text>
      <Text className="rounded-[8px] bg-[#1c1c1e] p-[16px] text-center text-[28px] font-bold tracking-[4px] text-[#f5f5f7]">
        {code}
      </Text>
    </EmailLayout>,
  );
}

export async function renderRecoveryEmail(url: string) {
  return render(
    <EmailLayout preview="Restore your Linkeh passkey" title="Restore your passkey">
      <Text className="text-[16px] leading-[24px] text-[#f5f5f7]">
        Use this link to create a replacement passkey for your Linkeh account. It expires in 15
        minutes and can be used once.
      </Text>
      <Button
        href={url}
        className="rounded-[8px] bg-[#f5f5f7] px-[20px] py-[14px] text-[16px] font-bold text-[#111113] no-underline"
      >
        Restore passkey
      </Button>
      <Text className="break-all text-[13px] leading-[20px] text-[#a1a1a6]">
        If the button doesn’t work, open this link: {url}
      </Text>
    </EmailLayout>,
  );
}
