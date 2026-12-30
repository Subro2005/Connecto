import { Resend } from "resend";

const sendEmail = async (to, subject, html) => {
    // Created here so a missing key does not crash the server at startup
    const resend = new Resend(process.env.RESEND_API_KEY);

    const { data, error } = await resend.emails.send({
        from: process.env.EMAIL_FROM,
        to,
        subject,
        html
    });

    if (error) {
        throw new Error(error.message);
    }
    return data;
};

export default sendEmail;
