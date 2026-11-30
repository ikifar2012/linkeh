import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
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
      <Body
        style={{
          backgroundColor: "#f5f4f0",
          fontFamily: "Arial, sans-serif",
          padding: "32px 16px",
        }}
      >
        <Container
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "16px",
            margin: "0 auto",
            maxWidth: "480px",
            padding: "32px",
          }}
        >
          <Text
            style={{ color: "#171717", fontSize: "20px", fontWeight: "bold", margin: "0 0 32px" }}
          >
            Linkeh
          </Text>
          <Heading
            style={{ color: "#171717", fontSize: "24px", lineHeight: "32px", margin: "0 0 16px" }}
          >
            {title}
          </Heading>
          {children}
          <Text
            style={{ color: "#737373", fontSize: "13px", lineHeight: "20px", marginTop: "32px" }}
          >
            If you didn’t request this, you can ignore this email.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export async function renderVerificationEmail(code: string) {
  return render(
    <EmailLayout preview="Your Linkeh verification code" title="Confirm your recovery email">
      <Text style={{ color: "#404040", fontSize: "16px", lineHeight: "24px" }}>
        Enter this code in Linkeh within 15 minutes:
      </Text>
      <Text
        style={{
          backgroundColor: "#f5f4f0",
          borderRadius: "8px",
          color: "#171717",
          fontSize: "28px",
          fontWeight: "bold",
          letterSpacing: "4px",
          padding: "16px",
          textAlign: "center",
        }}
      >
        {code}
      </Text>
    </EmailLayout>,
  );
}

export async function renderRecoveryEmail(url: string) {
  return render(
    <EmailLayout preview="Restore your Linkeh passkey" title="Restore your passkey">
      <Text style={{ color: "#404040", fontSize: "16px", lineHeight: "24px" }}>
        Use this link to create a replacement passkey for your Linkeh account. It expires in 15
        minutes and can be used once.
      </Text>
      <Button
        href={url}
        style={{
          backgroundColor: "#171717",
          borderRadius: "8px",
          color: "#ffffff",
          fontSize: "16px",
          fontWeight: "bold",
          padding: "14px 20px",
          textDecoration: "none",
        }}
      >
        Restore passkey
      </Button>
      <Text
        style={{ color: "#737373", fontSize: "13px", lineHeight: "20px", overflowWrap: "anywhere" }}
      >
        If the button doesn’t work, open this link: {url}
      </Text>
    </EmailLayout>,
  );
}
