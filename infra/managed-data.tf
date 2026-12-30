# For a network of schools: RDS for MySQL and DCS for Redis. Off by default, because one school does not need them.
# Turn on: -var managed_data=true, with TF_VAR_data_password in the environment.
# Warning: Terraform writes this password in its state file. Never share the state.

locals {
  managed = var.managed_data ? 1 : 0
}

data "huaweicloud_availability_zones" "here" {
  count = local.managed
}

data "huaweicloud_rds_flavors" "small" {
  count             = local.managed
  db_type           = "MySQL"
  db_version        = "8.0"
  instance_mode     = "single"
  availability_zone = data.huaweicloud_availability_zones.here[0].names[0]
}

data "huaweicloud_dcs_flavors" "small" {
  count          = local.managed
  engine_version = "6.0"
  cache_mode     = "single"
  capacity       = var.redis_gb
}

resource "huaweicloud_networking_secgroup" "data" {
  count                = local.managed
  name                 = "hand-lab-data"
  delete_default_rules = true
}

# Only the server of the lab can reach the database.
resource "huaweicloud_networking_secgroup_rule" "mysql" {
  count             = local.managed
  security_group_id = huaweicloud_networking_secgroup.data[0].id
  direction         = "ingress"
  ethertype         = "IPv4"
  protocol          = "tcp"
  port_range_min    = 3306
  port_range_max    = 3306
  remote_group_id   = huaweicloud_networking_secgroup.lab.id
}

resource "huaweicloud_rds_instance" "lab" {
  count             = local.managed
  name              = "hand-lab"
  flavor            = var.mysql_flavor != "" ? var.mysql_flavor : data.huaweicloud_rds_flavors.small[0].flavors[0].name
  vpc_id            = huaweicloud_vpc.lab.id
  subnet_id         = huaweicloud_vpc_subnet.lab.id
  security_group_id = huaweicloud_networking_secgroup.data[0].id
  availability_zone = [data.huaweicloud_availability_zones.here[0].names[0]]

  db {
    type     = "MySQL"
    version  = "8.0"
    password = var.data_password
  }

  volume {
    type = "CLOUDSSD"
    size = 40
  }

  backup_strategy {
    start_time = "02:00-03:00"
    keep_days  = 7
  }
}

resource "huaweicloud_rds_mysql_database" "lab" {
  count         = local.managed
  instance_id   = huaweicloud_rds_instance.lab[0].id
  name          = "lab"
  character_set = "utf8mb4"
}

# The server does not use the administrator of the database.
resource "huaweicloud_rds_mysql_account" "lab" {
  count       = local.managed
  instance_id = huaweicloud_rds_instance.lab[0].id
  name        = "lab"
  password    = var.data_password
}

resource "huaweicloud_rds_mysql_database_privilege" "lab" {
  count       = local.managed
  instance_id = huaweicloud_rds_instance.lab[0].id
  db_name     = huaweicloud_rds_mysql_database.lab[0].name

  users {
    name     = huaweicloud_rds_mysql_account.lab[0].name
    readonly = false
  }
}

resource "huaweicloud_dcs_instance" "lab" {
  count              = local.managed
  name               = "hand-lab"
  engine             = "Redis"
  engine_version     = "6.0"
  capacity           = var.redis_gb
  flavor             = data.huaweicloud_dcs_flavors.small[0].flavors[0].name
  availability_zones = [data.huaweicloud_availability_zones.here[0].names[0]]
  vpc_id             = huaweicloud_vpc.lab.id
  subnet_id          = huaweicloud_vpc_subnet.lab.id
  password           = var.data_password

  whitelists {
    group_name = "lab"
    ip_address = [huaweicloud_vpc_subnet.lab.cidr]
  }
}

# Read by set-data.sh, which sends them to the server by SSH.
output "data_settings" {
  sensitive = true
  value = var.managed_data ? join("\n", [
    "DATABASE_URL=mysql://lab:${var.data_password}@${huaweicloud_rds_instance.lab[0].private_ips[0]}:3306/lab",
    "REDIS_URL=redis://:${var.data_password}@${huaweicloud_dcs_instance.lab[0].domain_name}:6379",
  ]) : ""
}
