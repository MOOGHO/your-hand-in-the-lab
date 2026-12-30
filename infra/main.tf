# One small server for the lab, on Huawei Cloud. HW_ACCESS_KEY and HW_SECRET_KEY come from the environment.
# The MaaS key is never given to Terraform: it would be written in the state file.

terraform {
  required_version = ">= 1.6"
  required_providers {
    huaweicloud = {
      source  = "huaweicloud/huaweicloud"
      version = "1.103.0"
    }
  }
}

provider "huaweicloud" {
  region = var.region
}

data "huaweicloud_images_image" "ubuntu" {
  name        = "Ubuntu 24.04 server 64bit"
  most_recent = true
}

resource "huaweicloud_vpc" "lab" {
  name = "hand-lab"
  cidr = "10.20.0.0/16"
}

resource "huaweicloud_vpc_subnet" "lab" {
  name       = "hand-lab"
  cidr       = "10.20.1.0/24"
  gateway_ip = "10.20.1.1"
  vpc_id     = huaweicloud_vpc.lab.id
}

resource "huaweicloud_networking_secgroup" "lab" {
  name                 = "hand-lab"
  delete_default_rules = true
}

# 80 and 443 for the classes, 22 for one address only. WebRTC goes from phone to screen, not to this server.
resource "huaweicloud_networking_secgroup_rule" "in" {
  for_each = {
    http  = { port = 80, from = "0.0.0.0/0" }
    https = { port = 443, from = "0.0.0.0/0" }
    ssh   = { port = 22, from = var.admin_cidr }
  }
  security_group_id = huaweicloud_networking_secgroup.lab.id
  direction         = "ingress"
  ethertype         = "IPv4"
  protocol          = "tcp"
  port_range_min    = each.value.port
  port_range_max    = each.value.port
  remote_ip_prefix  = each.value.from
}

resource "huaweicloud_networking_secgroup_rule" "out" {
  security_group_id = huaweicloud_networking_secgroup.lab.id
  direction         = "egress"
  ethertype         = "IPv4"
  remote_ip_prefix  = "0.0.0.0/0"
}

resource "huaweicloud_vpc_eip" "lab" {
  publicip {
    type = "5_bgp"
  }
  bandwidth {
    share_type  = "PER"
    name        = "hand-lab"
    size        = var.bandwidth_mbit
    charge_mode = "traffic"
  }
}

resource "huaweicloud_compute_instance" "lab" {
  name               = "hand-lab"
  image_id           = data.huaweicloud_images_image.ubuntu.id
  flavor_id          = var.flavor
  key_pair           = var.key_pair
  security_group_ids = [huaweicloud_networking_secgroup.lab.id]
  system_disk_type   = "GPSSD"
  system_disk_size   = 40
  user_data          = templatefile("${path.module}/cloud-init.yaml", { site = local.site })

  network {
    uuid = huaweicloud_vpc_subnet.lab.id
  }
}

resource "huaweicloud_compute_eip_associate" "lab" {
  public_ip   = huaweicloud_vpc_eip.lab.address
  instance_id = huaweicloud_compute_instance.lab.id
}

# Copies of the database. The state of Terraform must never go in this bucket.
resource "huaweicloud_obs_bucket" "backup" {
  bucket     = var.backup_bucket
  acl        = "private"
  versioning = true

  # The server forgets an attempt after 90 days. Its copies must not keep it longer than a month more.
  lifecycle_rule {
    name    = "forget"
    enabled = true
    expiration {
      days = 30
    }
    noncurrent_version_expiration {
      days = 1
    }
  }
}

locals {
  # A free name with HTTPS for an address without a domain: phones refuse their sensors without HTTPS.
  site = var.domain != "" ? var.domain : "${replace(huaweicloud_vpc_eip.lab.address, ".", "-")}.sslip.io"
}

output "url" {
  value = "https://${local.site}/"
}

output "address" {
  value = huaweicloud_vpc_eip.lab.address
}
