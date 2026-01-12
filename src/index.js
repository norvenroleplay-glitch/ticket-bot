require('dotenv').config();
const {
    Client,
    GatewayIntentBits,
    PermissionsBitField,
    ChannelType,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder
} = require('discord.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// Função auxiliar para verificar se o usuário é staff
function isStaff(interaction) {
    return interaction.member.roles.cache.has('1460176114549919896'); // ID atualizado da staff
}

client.once('ready', async () => {
    console.log(`Bot online como ${client.user.tag}`);

    const guild = client.guilds.cache.first();

    // procura categoria "Suporte"
    let supportCategory = guild.channels.cache.find(
        c => c.type === ChannelType.GuildCategory && c.name === 'Suporte'
    );

    // se não existir, cria
    if (!supportCategory) {
        supportCategory = await guild.channels.create({
            name: 'Suporte',
            type: ChannelType.GuildCategory,
        });
    }

    // procura canal "abrir-ticket" dentro da categoria
    let supportChannel = guild.channels.cache.find(
        c => c.name === 'abrir-ticket' && c.parentId === supportCategory.id
    );

    // se não existir, cria em modo somente leitura e sem tópicos
    if (!supportChannel) {
        supportChannel = await guild.channels.create({
            name: 'abrir-ticket',
            type: ChannelType.GuildText,
            parent: supportCategory.id,
            permissionOverwrites: [
                {
                    id: guild.id, // todos os membros
                    allow: [PermissionsBitField.Flags.ViewChannel],
                    deny: [
                        PermissionsBitField.Flags.SendMessages,
                        PermissionsBitField.Flags.CreatePublicThreads,
                        PermissionsBitField.Flags.CreatePrivateThreads,
                        PermissionsBitField.Flags.SendMessagesInThreads
                    ],
                },
                {
                    id: client.user.id, // o bot
                    allow: [
                        PermissionsBitField.Flags.ViewChannel,
                        PermissionsBitField.Flags.SendMessages,
                        PermissionsBitField.Flags.CreatePublicThreads,
                        PermissionsBitField.Flags.CreatePrivateThreads,
                        PermissionsBitField.Flags.SendMessagesInThreads
                    ],
                }
            ],
        });
    }

    // cria botão "Abrir Ticket"
    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('abrir_ticket')
                .setLabel('🎫 Abrir Ticket')
                .setStyle(ButtonStyle.Primary)
        );

    // verifica se já existe mensagem com botão
    const messages = await supportChannel.messages.fetch({ limit: 10 });
    const exists = messages.find(m => m.components.length > 0);

    if (!exists) {
        await supportChannel.send({
            content: 'Clique no botão abaixo para abrir um ticket:',
            components: [row],
        });
    }
});

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton()) return;

    // abrir ticket
    if (interaction.customId === 'abrir_ticket') {
        const supportCategory = interaction.guild.channels.cache.find(
            c => c.type === ChannelType.GuildCategory && c.name === 'Suporte'
        );

        // verifica se já existe ticket do usuário
        const existingChannel = interaction.guild.channels.cache.find(
            c => c.name === `ticket-${interaction.user.username}` && c.parentId === supportCategory.id
        );

        if (existingChannel) {
            return interaction.reply({
                content: `❌ Você já possui um ticket aberto: ${existingChannel}`,
                ephemeral: true
            });
        }

        const channel = await interaction.guild.channels.create({
            name: `ticket-${interaction.user.username}`,
            type: ChannelType.GuildText,
            parent: supportCategory.id,
            permissionOverwrites: [
                {
                    id: interaction.guild.id,
                    deny: [PermissionsBitField.Flags.ViewChannel],
                },
                {
                    id: interaction.user.id,
                    allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages],
                },
                {
                    id: '1460176114549919896', // ID atualizado da staff
                    allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages],
                }
            ],
        });

        // embed estilizado dentro do ticket
        const embed = new EmbedBuilder()
            .setTitle('📩 Novo Ticket')
            .setDescription(`Ticket aberto por ${interaction.user}. Use os botões abaixo para gerenciar.`)
            .setColor(0x00AE86);

        // botões dentro do ticket
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('assumir')
                    .setLabel('✅ Assumir')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId('fechar')
                    .setLabel('🔒 Fechar')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId('excluir')
                    .setLabel('🗑️ Excluir')
                    .setStyle(ButtonStyle.Danger)
            );

        await channel.send({
            embeds: [embed],
            components: [row],
        });

        await interaction.reply({ content: `📩 Ticket criado: ${channel}`, ephemeral: true });
    }

    // assumir ticket
    if (interaction.customId === 'assumir') {
        if (!isStaff(interaction)) {
            return interaction.reply({ content: '❌ Apenas a staff pode assumir tickets.', ephemeral: true });
        }
        await interaction.reply(`${interaction.user} assumiu este ticket.`);
    }

    // fechar ticket
    if (interaction.customId === 'fechar') {
        if (!isStaff(interaction)) {
            return interaction.reply({ content: '❌ Apenas a staff pode fechar tickets.', ephemeral: true });
        }

        await interaction.channel.send('🔒 Este ticket foi fechado.');

        // bloqueia todos de enviar mensagens
        await interaction.channel.permissionOverwrites.edit(interaction.guild.id, {
            SendMessages: false
        });

        // adiciona botão "Reabrir"
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('reabrir')
                    .setLabel('🔓 Reabrir')
                    .setStyle(ButtonStyle.Primary)
            );

        await interaction.channel.send({
            content: 'Este ticket está fechado. Apenas a staff pode reabrir.',
            components: [row],
        });

        await interaction.reply({ content: 'Ticket fechado.', ephemeral: true });
    }

    // reabrir ticket
    if (interaction.customId === 'reabrir') {
        if (!isStaff(interaction)) {
            return interaction.reply({ content: '❌ Apenas a staff pode reabrir tickets.', ephemeral: true });
        }

        // libera todos novamente
        await interaction.channel.permissionOverwrites.edit(interaction.guild.id, {
            SendMessages: null // remove bloqueio
        });

        await interaction.channel.send('🔓 Este ticket foi reaberto pela staff.');
        await interaction.reply({ content: 'Ticket reaberto.', ephemeral: true });
    }

    // excluir ticket
    if (interaction.customId === 'excluir') {
        if (!isStaff(interaction)) {
            return interaction.reply({ content: '❌ Apenas a staff pode excluir tickets.', ephemeral: true });
        }
        await interaction.reply({ content: '🗑️ Ticket será excluído...', ephemeral: true });
        await interaction.channel.delete(); // apaga o canal do ticket
    }
});

console.log("Token carregado:", process.env.DISCORD_TOKEN);
client.login(process.env.DISCORD_TOKEN);