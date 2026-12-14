const argon2 = require('argon2');

async function main() {
    let password = '';

    process.stdin.setEncoding('utf8');

    for await (const fragmento of process.stdin) {
        password += fragmento;
    }

    if (password.length < 12) {
        throw new Error('La contraseña debe tener al menos 12 caracteres');
    }

    const hash = await argon2.hash(password, {
        type: argon2.argon2id,
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 4
    });

    process.stdout.write(hash);
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
