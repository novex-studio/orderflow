import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {PrismaClient} from "@prisma/client";

const prisma = new PrismaClient();

test("PostgreSQL enforces tenant boundaries on composite relations", async () => {
  const suffix = randomUUID();
  const orgA = await prisma.organization.create({
    data: {name: "Tenant A", slug: `tenant-a-${suffix}`}
  });
  const orgB = await prisma.organization.create({
    data: {name: "Tenant B", slug: `tenant-b-${suffix}`}
  });
  const userIds = [];

  try {
    const categoryB = await prisma.category.create({
      data: {organizationId: orgB.id, name: "Private category", slug: `private-${suffix}`}
    });
    const productA = await prisma.product.create({
      data: {organizationId: orgA.id, name: "Product A", sku: `SKU-${suffix}`, priceAmount: 1250}
    });
    const productB = await prisma.product.create({
      data: {organizationId: orgB.id, name: "Product B", sku: `SKU-${suffix}`, priceAmount: 2500}
    });
    const customerB = await prisma.customer.create({
      data: {organizationId: orgB.id, name: "Private customer"}
    });
    const userA = await prisma.user.create({
      data: {email: `tenant-a-${suffix}@example.test`, name: "Tenant A user"}
    });
    userIds.push(userA.id);
    const userB = await prisma.user.create({
      data: {email: `tenant-b-${suffix}@example.test`, name: "Tenant B user"}
    });
    userIds.push(userB.id);
    const membershipA = await prisma.membership.create({
      data: {organizationId: orgA.id, userId: userA.id, role: "OWNER"}
    });
    const membershipB = await prisma.membership.create({
      data: {organizationId: orgB.id, userId: userB.id, role: "OWNER"}
    });
    const orderA = await prisma.order.create({
      data: {organizationId: orgA.id, orderNumber: `ORD-A-${suffix}`}
    });

    const completionTime = new Date("2026-06-15T12:30:00.000Z");
    const completedOrder = await prisma.order.create({
      data: {
        organizationId: orgA.id,
        orderNumber: `ORD-COMPLETED-${suffix}`,
        status: "COMPLETED",
        completedAt: completionTime
      },
      select: {completedAt: true, status: true}
    });
    assert.equal(completedOrder.status, "COMPLETED");
    assert.equal(completedOrder.completedAt?.toISOString(), completionTime.toISOString());

    const visibleProducts = await prisma.product.findMany({
      where: {organizationId: orgA.id},
      select: {id: true}
    });
    assert.deepEqual(visibleProducts.map(({id}) => id), [productA.id]);

    await assert.rejects(
      prisma.product.create({
        data: {
          organizationId: orgA.id,
          categoryId: categoryB.id,
          name: "Cross-tenant category reference",
          priceAmount: 100
        }
      }),
      (error) => error?.code === "P2003"
    );

    await assert.rejects(
      prisma.order.create({
        data: {
          organizationId: orgA.id,
          customerId: customerB.id,
          orderNumber: `ORD-CROSS-${suffix}`
        }
      }),
      (error) => error?.code === "P2003"
    );

    await assert.rejects(
      prisma.notification.create({
        data: {
          organizationId: orgA.id,
          recipientMembershipId: membershipB.id,
          type: "ORDER_CREATED",
          title: "Cross-tenant notification",
          body: "This must be rejected"
        }
      }),
      (error) => error?.code === "P2003"
    );

    await assert.rejects(
      prisma.telegramIdentity.create({
        data: {
          organizationId: orgA.id,
          membershipId: membershipB.id,
          telegramUserId: `telegram-${suffix}`
        }
      }),
      (error) => error?.code === "P2003"
    );

    await prisma.notification.create({
      data: {
        organizationId: orgA.id,
        recipientMembershipId: membershipA.id,
        type: "ORDER_CREATED",
        title: "Tenant A notification",
        body: "Valid same-tenant reference"
      }
    });
    await prisma.telegramIdentity.create({
      data: {
        organizationId: orgA.id,
        membershipId: membershipA.id,
        telegramUserId: `telegram-a-${suffix}`
      }
    });

    await assert.rejects(
      prisma.orderItem.create({
        data: {
          organizationId: orgA.id,
          orderId: orderA.id,
          productId: productB.id,
          nameSnapshot: productB.name,
          unitPriceAmount: productB.priceAmount,
          quantity: 1,
          lineTotalAmount: productB.priceAmount
        }
      }),
      (error) => error?.code === "P2003"
    );

    const sameSkuInOtherTenant = await prisma.product.findFirst({
      where: {organizationId: orgB.id, sku: `SKU-${suffix}`}
    });
    assert.equal(sameSkuInOtherTenant?.id, productB.id);

    const telegramCustomerA = await prisma.customer.create({
      data: {
        organizationId: orgA.id,
        name: "Telegram buyer A",
        telegramUserId: `buyer-${suffix}`,
        telegramUsername: "buyer_a"
      }
    });
    const telegramCustomerB = await prisma.customer.create({
      data: {
        organizationId: orgB.id,
        name: "Telegram buyer B",
        telegramUserId: `buyer-${suffix}`
      }
    });
    assert.notEqual(telegramCustomerA.id, telegramCustomerB.id);
    await assert.rejects(
      prisma.customer.create({
        data: {
          organizationId: orgA.id,
          name: "Duplicate Telegram buyer",
          telegramUserId: `buyer-${suffix}`
        }
      }),
      (error) => error?.code === "P2002"
    );

    const telegramUpdateId = `telegram-update-${suffix}`;
    await prisma.orderEvent.create({
      data: {
        organizationId: orgA.id,
        orderId: orderA.id,
        type: "ORDER_CREATED",
        telegramUpdateId
      }
    });

    await assert.rejects(
      prisma.orderEvent.create({
        data: {
          organizationId: orgA.id,
          orderId: orderA.id,
          type: "ORDER_CREATED",
          telegramUpdateId
        }
      }),
      (error) => error?.code === "P2002"
    );

    // Non-Telegram events may omit the id; PostgreSQL unique indexes allow multiple NULLs.
    await prisma.orderEvent.createMany({
      data: [
        {organizationId: orgA.id, orderId: orderA.id, type: "STATUS_CHANGED"},
        {organizationId: orgA.id, orderId: orderA.id, type: "NOTE_ADDED"}
      ]
    });
  } finally {
    await prisma.organization.deleteMany({
      where: {id: {in: [orgA.id, orgB.id]}}
    });
    if (userIds.length) {
      await prisma.user.deleteMany({where: {id: {in: userIds}}});
    }
  }
});

test.after(async () => {
  await prisma.$disconnect();
});
