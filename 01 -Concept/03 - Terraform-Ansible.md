# Lecture Note: Infrastructure as Code with Terraform (and a First Look at Ansible)

**Level:** Beginner
**Duration:** 90 minutes (see the timing plan at the end)
**Prerequisites:** Basic command line, and knowing what a server, an IP address and SSH are
**Hands-on lab:** [03-terraform-ansible](../03-terraform-ansible/README.md): build a cloud server with Terraform, then set it up with Ansible to run a Docker app

---

## How to Use This Note

Terraform and Ansible are each big enough for a full course. In 90 minutes, the goal is **not** to cover everything. The goal is to understand:

1. **Why** we manage infrastructure with code
2. The **handful of Terraform ideas** you use every single day
3. **Where Ansible fits** next to Terraform
4. How to **keep practising on your own** with the lab

Sections marked **"Know this cold"** are the parts that matter most. Everything else you can look up when you need it.

---

## Learning Objectives

By the end of this session, learners should be able to:

1. Explain what Infrastructure as Code (IaC) is and why SREs rely on it
2. Describe Terraform's core building blocks: providers, resources, data sources, variables, outputs and state
3. Run the Terraform workflow: `init`, `plan`, `apply`, `destroy`, and read a plan safely
4. Explain what the state file is and why it must be protected
5. Explain the difference between **provisioning** (Terraform) and **configuration** (Ansible)
6. Describe Ansible's building blocks: inventory, playbook, task, module, idempotency
7. Build and configure a server on their own using the lab

---

## Part 1: Why Infrastructure as Code?

### The old way: "ClickOps"

Someone logs in to the cloud console, clicks through 20 screens, and creates a server. It works. Six months later:

- Nobody remembers which settings they chose.
- The test server and the production server are "almost" the same.
- The person who built it has left the company.
- Rebuilding after a disaster takes days of guessing.

### The new way: infrastructure described in code

You write a file that says *"I want one Ubuntu server, this size, with port 80 open."* A tool reads the file and makes the cloud match it.

| Benefit | What it means in practice |
|---|---|
| **Repeatable** | Build the same server in test, staging and production, every time |
| **Reviewable** | Changes go through pull requests, like application code |
| **Version controlled** | Git history shows who changed what, when and why |
| **Fast recovery** | Lost a region? Run the code again somewhere else |
| **Documentation** | The code *is* the documentation of what exists |

### Why SREs care

In the incident management module, you learned that **most incidents follow a change**. IaC makes changes safer:

- You **preview** a change (`terraform plan`) before making it.
- You **review** it in a pull request.
- You can **roll back** by reverting the commit and applying again.
- You stop **drift**: servers slowly becoming different from each other because of manual fixes.

> Reliability starts before production. If you can't rebuild it from code, you don't fully control it.

---

## Part 2: Terraform Core Concepts (Know This Cold)

**Terraform** is a tool by HashiCorp that creates and manages infrastructure (servers, networks, databases, DNS, and much more) on almost any platform. You write code in **HCL** (HashiCorp Configuration Language), files ending in `.tf`.

> **Side note:** **OpenTofu** is a community-run, open-source fork of Terraform. The commands are the same (`tofu` instead of `terraform`). Everything in this note applies to both.

### Terraform is declarative

You describe **what you want**, not the steps to get there.

- **Imperative** (a shell script): "Create a server. Then open port 80. Then..."
- **Declarative** (Terraform): "There should be one server with port 80 open."

If the server already exists, Terraform does nothing. If it's missing, Terraform creates it. If it's different, Terraform changes it. Terraform works out the steps for you.

### The six building blocks

#### 1. Provider: the plugin that talks to a platform

```hcl
provider "aws" {
  region = "eu-west-2"
}
```

There are providers for AWS, Azure, Google Cloud, Kubernetes, GitHub, Cloudflare, Datadog and thousands more. `terraform init` downloads them.

#### 2. Resource: something Terraform creates and manages

```hcl
resource "aws_instance" "web" {
  ami           = "ami-0abc123..."
  instance_type = "t3.micro"
}
```

Read it as: *resource TYPE "LOCAL NAME"*. The type (`aws_instance`) comes from the provider. The local name (`web`) is your label, used to refer to it elsewhere as `aws_instance.web`.

#### 3. Data source: read something that already exists

```hcl
data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"]   # Canonical, the publisher of Ubuntu
  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"]
  }
}
```

Terraform looks it up but never creates, changes or deletes it. Use it as `data.aws_ami.ubuntu.id`.

#### 4. Variable: an input, so the same code works in different places

```hcl
variable "instance_type" {
  type    = string
  default = "t3.micro"
}

# used as:
instance_type = var.instance_type
```

Set values in a `terraform.tfvars` file, on the command line (`-var="instance_type=t3.small"`), or with environment variables (`TF_VAR_instance_type`).

#### 5. Output: a value Terraform prints after it runs

```hcl
output "public_ip" {
  value = aws_instance.web.public_ip
}
```

Outputs give you (or other tools, like Ansible) the information you need, such as an IP address.

#### 6. State: Terraform's memory

After `apply`, Terraform writes a file called **`terraform.tfstate`**. It records what Terraform created and the real IDs in the cloud (for example "`aws_instance.web` is `i-0a1b2c3d`").

On every `plan`, Terraform compares three things:

```
Your code  (what you want)
    vs
State file (what Terraform thinks exists)
    vs
The real cloud (what actually exists)
```

Then it works out the changes needed to make the real world match your code.

### Dependencies happen automatically

When one resource refers to another, Terraform knows the order:

```hcl
resource "aws_instance" "web" {
  vpc_security_group_ids = [aws_security_group.web.id]   # uses the security group
}
```

Terraform creates the security group first, then the server. On `destroy`, it goes in reverse.

---

## Part 3: The Terraform Workflow (Know This Cold)

```
write code -> terraform init -> terraform plan -> terraform apply -> ... -> terraform destroy
```

| Command | What it does | When |
|---|---|---|
| `terraform init` | Downloads providers, sets up the state backend | First time, or after adding a provider |
| `terraform fmt` | Formats your code neatly | Before every commit |
| `terraform validate` | Checks the code is valid | Before every commit |
| `terraform plan` | Shows what **would** change. Changes nothing. | Before every apply |
| `terraform apply` | Makes the changes (asks for "yes") | When the plan looks right |
| `terraform output` | Shows the outputs again | Any time |
| `terraform destroy` | Deletes everything in this configuration | When you're done (labs!) |

### How to read a plan

This is the most important skill in this whole lesson. **The plan tells you exactly what will happen. Read it every time.**

| Symbol | Meaning | Risk |
|---|---|---|
| `+` | Create | Low |
| `~` | Update in place | Usually low |
| `-` | Destroy | **High**: check twice |
| `-/+` | Destroy, then create a replacement ("forces replacement") | **High**: the old one is deleted, data may be lost, IP may change |

The summary line:

```
Plan: 1 to add, 1 to change, 1 to destroy.
```

> **Rule of thumb:** if you see `destroy` or `forces replacement` and you didn't expect it, **stop**. Don't type yes. Find out why.

Many real outages started with someone typing `yes` without reading a plan that said `-/+` on a database.

---

## Part 4: State and Team Practices (What Matters in Real Jobs)

You don't need to master these today, but you must know they exist.

### Protect the state file

- The state file can contain **secrets** (passwords, keys) in plain text.
- **Never commit `terraform.tfstate` to Git.** The lab's `.gitignore` already excludes it.
- If you lose the state file, Terraform forgets what it created. The resources still exist (and still cost money), but Terraform no longer manages them.

### Remote state and locking

On a team, state lives in a shared, secure place instead of one person's laptop:

| Platform | Common remote backend |
|---|---|
| AWS | S3 bucket (with state locking) |
| Azure | Storage Account blob container |
| Any | HCP Terraform (Terraform Cloud) |

**Locking** stops two people running `apply` at the same time and corrupting the state.

### Other good habits

| Habit | Why |
|---|---|
| Pin provider versions (`version = "~> 5.0"`) | An automatic major upgrade can break your code |
| Commit `.terraform.lock.hcl` | Everyone uses exactly the same provider versions |
| Use variables, not hard-coded values | Same code for dev, staging and production |
| Tag every resource | Know who owns what and what it costs |
| Don't change Terraform-managed resources by hand | Manual changes cause drift, and Terraform may undo them |
| Run `plan` in CI on every pull request | Reviewers see the real impact of a change |
| Use **modules** for repeated patterns | A module is a reusable package of Terraform code, like a function |

---

## Part 5: Where Ansible Fits

Terraform is excellent at creating infrastructure. It is **not** the right tool for what happens **inside** the server: installing packages, editing config files, starting services, deploying apps.

That's where **Ansible** comes in.

| | Terraform | Ansible |
|---|---|---|
| Main job | **Provisioning**: create servers, networks, databases | **Configuration**: set up what runs on the servers |
| Style | Declarative | Mostly declarative (tasks run in order) |
| Language | HCL (`.tf`) | YAML (`.yml`) |
| Keeps state? | Yes, a state file | No, it checks the server each time |
| Connects to | Cloud APIs | Servers over SSH (or WinRM for Windows) |
| Typical example | "Create an Ubuntu VM with port 80 open" | "Install Docker and run the app container" |

> **Simple way to remember:** Terraform builds the house. Ansible furnishes it.

They work together: Terraform creates the server and outputs its IP address, then Ansible uses that IP to configure it. In the lab, Terraform even writes Ansible's inventory file for you.

---

## Part 6: Ansible Essentials (Brief)

**Ansible** (by Red Hat) connects to servers over SSH and runs tasks on them. It is **agentless**: nothing needs to be installed on the servers except Python and SSH, which most Linux servers already have.

### The building blocks

#### Inventory: which servers to manage

```ini
[web]
18.130.10.20 ansible_user=ubuntu ansible_ssh_private_key_file=~/.ssh/sre-lab
```

Servers are grouped (`[web]`, `[db]`) so you can target a group.

#### Module: a unit of work

Ansible has thousands of built-in modules: `apt` (install packages), `service` (start and stop services), `template` (write config files), `user`, `file`, `docker_compose_v2` and more.

Quick one-off command (an "ad-hoc" command):

```bash
ansible web -m ping
```

#### Task and playbook: the steps to run

A **playbook** is a YAML file listing **tasks**. Each task uses one module.

```yaml
- name: Set up web servers
  hosts: web
  become: true            # use sudo
  tasks:
    - name: Install nginx
      ansible.builtin.apt:
        name: nginx
        state: present

    - name: Make sure nginx is running
      ansible.builtin.service:
        name: nginx
        state: started
        enabled: true
```

Run it with:

```bash
ansible-playbook playbook.yml
```

#### Variables and templates

Variables (for example in `group_vars/all.yml`) let you reuse the same playbook with different values. **Templates** (Jinja2, `.j2` files) are config files with placeholders that Ansible fills in:

```html
<p>{{ app_message }}</p>
```

### Idempotency (Know This Cold)

Notice the words `state: present` and `state: started`. You describe the **desired state**, not a command. Ansible checks first:

- nginx not installed? Install it. Reports **changed**.
- nginx already installed? Do nothing. Reports **ok**.

So you can run the same playbook 10 times safely. The recap at the end shows what happened:

```
PLAY RECAP
18.130.10.20 : ok=13  changed=0  unreachable=0  failed=0
```

`changed=0` on a second run means the server already matches your code. That's exactly what you want.

### Things to learn next (not today)

- **Roles:** package tasks, templates and variables into reusable units
- **Handlers:** run a task only when something changed (for example, restart nginx only if its config changed)
- **Ansible Vault:** encrypt secrets in your repo
- **Ansible Galaxy:** download community roles and collections

---

## Part 7: Putting It Together (The Lab)

```
terraform apply          ->  server exists (empty)
        │
        └─ writes ansible/inventory.ini
                  │
ansible-playbook  ->  Docker installed, app running
        │
browser           ->  http://SERVER_IP shows the ShopSneakers page
```

The lab also lets you practise the SRE ideas that matter most:

| Exercise | SRE lesson |
|---|---|
| Run the playbook twice | Idempotency: safe to re-run |
| Stop the container by hand, re-run the playbook | Code is the source of truth, drift gets fixed |
| Delete a firewall rule in the console, run `terraform plan` | Terraform detects drift in infrastructure |
| Change the OS image, read the plan | Spotting a dangerous "forces replacement" |
| Destroy and rebuild everything | Disaster recovery in minutes, not days |

---

## Common Beginner Mistakes

| Mistake | Better approach |
|---|---|
| Typing `yes` without reading the plan | Read every `-` and `-/+` line first |
| Committing `terraform.tfstate` or `.tfvars` with secrets | Use `.gitignore` and a remote backend |
| Fixing a server by hand "just this once" | Change the code and re-run it |
| Forgetting to destroy lab resources | Run `terraform destroy` at the end of every session |
| Opening SSH (port 22) to the whole internet | Limit SSH to your own IP (the lab does this for you) |
| Using Terraform to install packages on servers | Use Terraform to build, Ansible to configure |
| Hard-coding values like region and size | Use variables |

---

## Quick Quiz

1. What is the difference between declarative and imperative?
2. What does `terraform plan` do, and why should you always run it before `apply`?
3. What does `-/+` mean in a plan?
4. Why must you never commit the state file to Git?
5. What is the difference between a resource and a data source?
6. Terraform or Ansible: which would you use to (a) create a VM, (b) install Docker on it?
7. What does "agentless" mean for Ansible?
8. You run a playbook a second time and the recap says `changed=0`. Is something wrong?

### Answers

1. Declarative describes the end result you want. Imperative lists the steps to get there.
2. It previews exactly what will be created, changed or destroyed, without changing anything. It lets you catch mistakes (like an unexpected destroy) before they happen.
3. The resource will be destroyed and replaced with a new one ("forces replacement"). Data may be lost and IDs or IPs may change.
4. It can contain secrets in plain text, and it must be shared safely with locking, which Git can't provide.
5. A resource is created and managed by Terraform. A data source only reads something that already exists.
6. (a) Terraform. (b) Ansible.
7. Nothing needs to be installed on the managed servers. Ansible connects over SSH and uses the Python already there.
8. No. It means the server already matches the playbook. That's idempotency working.

---

## Glossary

| Term | Meaning |
|---|---|
| **IaC** | Infrastructure as Code: managing infrastructure with code files instead of manual clicks |
| **Provisioning** | Creating infrastructure (servers, networks, databases) |
| **Configuration management** | Setting up software and settings on existing servers |
| **HCL** | HashiCorp Configuration Language, used in `.tf` files |
| **Provider** | Terraform plugin that talks to a platform's API |
| **Resource** | Something Terraform creates and manages |
| **Data source** | Something Terraform reads but doesn't manage |
| **State** | Terraform's record of what it manages |
| **Drift** | When real infrastructure no longer matches the code |
| **Module** | Reusable package of Terraform code |
| **Inventory** | Ansible's list of servers |
| **Playbook** | Ansible YAML file of tasks to run on servers |
| **Module (Ansible)** | A unit of work, such as `apt` or `service` |
| **Idempotent** | Running it again gives the same result with no extra changes |
| **Agentless** | No software needs installing on the managed servers |

---

## Instructor Timing Plan (90 minutes)

| Time | Section | Notes |
|---|---|---|
| 0 to 10 min | Part 1: Why IaC | Start with the ClickOps story. Ask: "Who has clicked through a cloud console to build something?" |
| 10 to 35 min | Parts 2 and 3: Terraform concepts and workflow | Walk through `terraform/aws/main.tf` from the lab on screen, block by block |
| 35 to 50 min | Live demo: `init`, `plan`, `apply` | Build the server live. Pause on the plan output and read it together |
| 50 to 55 min | Part 4: State and team practices | Keep it short. Stress: never commit state, always read the plan |
| 55 to 75 min | Parts 5 and 6: Ansible | Show `playbook.yml`, then run it against the server from the demo. Run it a second time to show `changed=0` |
| 75 to 85 min | Part 7 and drift demo | Stop the container by hand, re-run the playbook, refresh the browser |
| 85 to 90 min | Homework and `terraform destroy` | Learners complete the lab exercises on their own. Destroy the demo server in front of them |

**Tip:** run `terraform apply` once **before** class, then `destroy`, so providers are downloaded and you know your credentials work. Live demos fail on Wi-Fi and expired logins more often than on code.

**If you are short on time:** skip Part 4 and the drift demo. The must-haves are the plan symbols, the state file warning, and the Terraform vs Ansible split.

---

## Further Reading

- Terraform tutorials (free): developer.hashicorp.com/terraform/tutorials
- OpenTofu documentation: opentofu.org/docs
- Ansible getting started: docs.ansible.com
- *Terraform: Up and Running* by Yevgeniy Brikman (O'Reilly)
